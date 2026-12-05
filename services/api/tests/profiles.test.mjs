import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { profileRequest } from "../src/profiles.ts";

function database() {
  const sql = new DatabaseSync(":memory:");
  const migrations = new URL("../migrations/", import.meta.url);
  for (const name of readdirSync(migrations).filter((file) => file.endsWith(".sql")).sort()) {
    sql.exec(readFileSync(new URL(name, migrations), "utf8"));
  }
  const db = {
    prepare(query) {
      let values = [];
      const statement = {
        bind(...args) { values = args; return statement; },
        first() { return sql.prepare(query).get(...values) || null; },
        run() { return { meta: sql.prepare(query).run(...values) }; },
        all() { return { results: sql.prepare(query).all(...values) }; },
        execute() {
          return query.trim().startsWith("SELECT") ? statement.all() : statement.run();
        },
      };
      return statement;
    },
    batch(commands) {
      sql.exec("BEGIN");
      try {
        const result = commands.map((command) => command.execute());
        sql.exec("COMMIT");
        return result;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return { db, sql };
}

function request(db, path, method = "GET", body, user = "user-1") {
  return profileRequest(new Request(`https://api.test/api/profiles${path}`, {
    method,
    ...(body ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
  }), db, user);
}

test("profile settings enforce ownership, exact PIN length, hashing, and retry limits", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member-1','user-1','Sarah')");
    const changes = { name: "Sam", avatar: "girl", pin: "0123" };
    assert.equal((await request(db, "/member-1", "PUT", changes, "user-2")).status, 404);
    for (const pin of ["123", "12345", "abcd", 1234]) {
      assert.equal((await request(db, "/member-1", "PUT", { ...changes, pin })).status, 400);
    }
    assert.equal((await request(db, "/member-1", "PUT", changes)).status, 200);
    const stored = sql.prepare("SELECT * FROM profile_settings").get();
    assert.notEqual(stored.pin_hash, "0123");
    assert.equal(stored.pin_hash.length, 64);
    assert.ok(stored.pin_salt);
    const visible = await (await request(db, "")).json();
    assert.equal(visible[0].name, "Sam");
    assert.equal(visible[0].avatar, "girl");
    assert.ok(visible[0].hasPin);
    assert.equal(visible[0].pin_hash, undefined);
    assert.equal((await request(db, "/member-1/unlock", "POST", { pin: "0123" })).status, 200);
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.equal((await request(db, "/member-1/unlock", "POST", { pin: "9999" })).status, 403);
    }
    assert.equal((await request(db, "/member-1/unlock", "POST", { pin: "0123" })).status, 429);
    assert.equal((await request(db, "/member-1", "PUT", { ...changes, pin: null })).status, 200);
    assert.equal(sql.prepare("SELECT pin_hash FROM profile_settings").get().pin_hash, null);
  } finally { sql.close(); }
});

test("owner settings persist separately from account identity; deletion removes only owned data", async () => {
  const { db, sql } = database();
  try {
    const owner = { name: "Display name", avatar: "woman" };
    assert.equal((await request(db, "/owner%3Auser-1", "PUT", owner)).status, 200);
    assert.equal((await (await request(db, "")).json())[0].role, "Owner");
    assert.equal((await request(db, "/owner%3Auser-1", "DELETE")).status, 403);
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member-1','user-1','Member')");
    await request(db, "/member-1", "PUT", { name: "Member", avatar: "boy" });
    assert.equal((await request(db, "/member-1", "DELETE", undefined, "user-2")).status, 404);
    assert.equal((await request(db, "/member-1", "DELETE")).status, 200);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM profiles").get().n, 0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM profile_settings").get().n, 1);
  } finally { sql.close(); }
});

test("creation validates the complete draft and atomically saves type and optional PIN", async () => {
  const { db, sql } = database();
  try {
    for (const invalid of [
      { name: "   ", avatar: "man" },
      { name: "Member", avatar: "invalid" },
      { name: "Member", avatar: "woman", pin: "123" },
      { name: "Member", avatar: "woman", pin: "12345" },
      { name: "Member", avatar: "woman", goal: "unknown" },
      { name: "Member", avatar: "woman", goals: ["build-muscle", "unknown"] },
      { name: "Member", avatar: "woman", goals: "build-muscle" },
    ]) {
      assert.equal((await request(db, "", "POST", invalid)).status, 400);
      assert.equal(sql.prepare("SELECT count(*) AS n FROM profiles").get().n, 0);
      assert.equal(sql.prepare("SELECT count(*) AS n FROM profile_settings").get().n, 0);
    }
    const response = await request(db, "", "POST", {
      name: " Sarah ", avatar: "woman", pin: "0123", goal: "build-muscle",
      goals: ["build-muscle", "improve-fitness"],
    });
    assert.equal(response.status, 201);
    const created = await response.json();
    assert.equal(created.name, "Sarah");
    assert.equal(created.avatar, "woman");
    assert.equal(created.hasPin, true);
    assert.equal(created.goal, "build-muscle");
    assert.deepEqual(created.goals, ["build-muscle", "improve-fitness"]);
    const edited = await (await request(db, `/${created.id}`, "PUT", {
      name: "Sarah", avatar: "girl",
    })).json();
    assert.equal(edited.goal, "build-muscle");
    assert.deepEqual(edited.goals, created.goals);
    assert.deepEqual((await (await request(db, "")).json())[0].goals, created.goals);
    assert.equal((await (await request(db, "")).json())[0].goal, "build-muscle");
    assert.equal(created.pin_hash, undefined);
    assert.equal((await request(db, `/${created.id}/unlock`, "POST", { pin: "0123" })).status, 200);
    for (const pin of [null, "", undefined]) {
      const noPin = await (await request(db, "", "POST", { name: "No PIN", avatar: "boy", pin })).json();
      assert.equal(noPin.hasPin, false);
      assert.equal(sql.prepare("SELECT pin_hash FROM profile_settings WHERE profile_id = ?")
        .get(noPin.id).pin_hash, null);
    }
    sql.exec(`CREATE TRIGGER reject_settings BEFORE INSERT ON profile_settings
      BEGIN SELECT RAISE(ABORT, 'Simulated storage failure'); END`);
    await assert.rejects(() => request(db, "", "POST", { name: "Not created", avatar: "girl" }));
    assert.equal(sql.prepare("SELECT count(*) AS n FROM profiles WHERE name = 'Not created'")
      .get().n, 0);
  } finally { sql.close(); }
});

test("measurements persist with units, survive unrelated edits, and validate numeric values", async () => {
  const { db, sql } = database();
  try {
    const data = { name: "Member", avatar: "woman", weightLb: 180, heightInches: 70,
      age: 31, measurementUnit: "metric" };
    const created = await (await request(db, "", "POST", data)).json();
    assert.equal(created.weightLb, 180);
    assert.equal(created.heightInches, 70);
    assert.equal(created.age, 31);
    assert.equal(created.measurementUnit, "metric");
    const changed = await (await request(db, `/${created.id}`, "PUT", {
      name: "Renamed", avatar: "girl",
    })).json();
    assert.equal(changed.weightLb, 180);
    assert.equal(changed.heightInches, 70);
    assert.equal(changed.age, 31);
    assert.equal(changed.measurementUnit, "metric");
    const listed = await (await request(db, "")).json();
    assert.equal(listed[0].age, 31);
    for (const invalid of [
      { weightLb: -1 }, { weightLb: "180" }, { heightInches: 0 }, { heightInches: 121 },
      { age: 20.5 }, { age: -1 }, { measurementUnit: "unknown" },
    ]) {
      assert.equal((await request(db, "", "POST", { ...data, ...invalid })).status, 400);
    }
    const cleared = await (await request(db, `/${created.id}`, "PUT", {
      name: "Renamed", avatar: "girl", weightLb: null, heightInches: null, age: null,
    })).json();
    assert.equal(cleared.weightLb, null);
    assert.equal(cleared.heightInches, null);
    assert.equal(cleared.age, null);
  } finally { sql.close(); }
});
