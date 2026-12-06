import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/database.mjs";
import { exerciseRequest } from "../src/exercises.ts";
import { profileRequest } from "../src/profiles.ts";

function request(db, path, method = "GET", body, user = "user-1") {
  return exerciseRequest(new Request(`https://api.test/api${path}`, {
    method, ...(body ? { body: JSON.stringify(body) } : {}),
  }), db, user, async (key) => `https://assets.test/${key}`);
}

test("workout configuration preserves order, optional targets, ownership, and atomic edits", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member-1','user-1','Sarah')");
    const draft = { profileId: "owner:user-1", name: "Strength and core", exercises: [
      { id: "air-squats", sets: 3, reps: 12, workSeconds: null, restSeconds: 45 },
      { id: "plank", sets: null, reps: null, workSeconds: 30, restSeconds: 0 },
    ] };
    for (const exercises of [[draft.exercises[0], draft.exercises[0]],
      [{ id: "missing" }], [{ id: "plank", sets: 0 }], [{ id: "plank", reps: 1.5 }],
      [{ id: "plank", workSeconds: 0 }], [{ id: "plank", restSeconds: -1 }],
      [{ id: "plank", sets: "3" }], [{ id: "plank", restSeconds: 86400 }],
      [{ id: "plank", workSeconds: 86400 }]]) {
      assert.equal((await request(db, "/plans", "POST", { ...draft, exercises })).status, 400);
    }
    assert.equal(sql.prepare("SELECT count(*) AS n FROM workout_plans").get().n, 0);
    const response = await request(db, "/plans", "POST", draft);
    assert.equal(response.status, 201);
    const created = await response.json();
    const path = `/plans/${created.id}`;
    const read = async () => (await (await request(db, "/plans?profileId=owner:user-1")).json())[0];
    const saved = await read();
    assert.deepEqual(saved.exercises.map(({ name: _name, ...item }) => item), draft.exercises);
    assert.equal((await request(db, path, "PUT", draft, "user-2")).status, 404);
    assert.equal((await request(db, path, "PUT", { ...draft, profileId: "member-1" })).status, 404);
    const edited = { ...draft, name: "Core first", exercises: [
      { id: "plank", sets: 2, reps: null, workSeconds: 86399, restSeconds: 86399 },
      { id: "air-squats", sets: null, reps: null, workSeconds: null, restSeconds: 0 },
    ] };
    assert.equal((await request(db, path, "PUT", edited)).status, 200);
    const updated = await read();
    assert.equal(updated.name, "Core first");
    assert.deepEqual(updated.exercises.map(({ name: _name, ...item }) => item), edited.exercises);
    sql.exec(`CREATE TRIGGER reject_workout_edit BEFORE INSERT ON plan_exercises
      BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END`);
    await assert.rejects(() => request(db, path, "PUT", draft));
    assert.deepEqual(await read(), updated);
  } finally { sql.close(); }
});

test("empty workouts can be created and remain after removing their final exercise", async () => {
  const { db, sql } = database();
  try {
    const empty = { profileId: "owner:user-1", name: "Draft workout", exercises: [] };
    const response = await request(db, "/plans", "POST", empty);
    assert.equal(response.status, 201);
    const workout = await response.json();
    assert.deepEqual(workout.exercises, []);
    const read = async () => (await (await request(db, "/plans?profileId=owner:user-1")).json())[0];
    assert.deepEqual((await read()).exercises, []);
    const path = `/plans/${workout.id}`;
    assert.equal((await request(db, `${path}/exercises`, "POST", {
      profileId: empty.profileId, exerciseId: "plank",
    })).status, 200);
    assert.equal((await read()).exercises.length, 1);
    assert.equal((await request(db, path, "PUT", empty)).status, 200);
    assert.deepEqual((await read()).exercises, []);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM workout_plans").get().n, 1);
    assert.equal((await request(db, path, "PUT", empty, "user-2")).status, 404);
  } finally { sql.close(); }
});

test("exercise library filters, signs only catalog images, and scopes favorites to profiles", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member-1','user-1','Sarah')");
    const query = "/exercises?profileId=owner:user-1&avatar=woman";
    const rows = await (await request(db, query)).json();
    assert.equal(rows.length, 6);
    assert.equal(rows[0].id, "air-squats");
    assert.equal(rows[0].favorite, false);
    assert.deepEqual(rows[0].primaryMuscles, ["Quadriceps", "Glutes"]);
    assert.ok(rows[0].secondaryMuscles.includes("Lower back"));
    assert.ok(rows[0].secondaryMuscles.includes("Shoulders (arms held forward)"));
    assert.equal(rows[0].images.length, 3);
    assert.ok(rows[0].images.every((url) => url.startsWith(
      "https://assets.test/workouts/air-squats/woman-air-squats-")));
    const shuffle = rows.find((row) => row.id === "lateral-shuffle");
    assert.deepEqual(shuffle.images, []);
    assert.deepEqual(shuffle.sprite, {
      src: "https://assets.test/workouts/lateral-shuffle/woman-lateral-shuffle.png",
      frameCount: 4, frameWidth: 543, frameHeight: 724, duration: 1000, reverse: false, loop: true,
    });
    const lunges = rows.find((row) => row.id === "lunges");
    assert.deepEqual(lunges.sprite.frameSequence, [3, 1, 2, 3, 4, 5]);
    assert.equal(lunges.sprite.frameCount, 5);
    assert.equal(lunges.sprite.frameWidth * lunges.sprite.frameCount, 2172);
    const hops = rows.find((row) => row.id === "vertical-hopps");
    assert.equal(hops.name, "Vertical Hops");
    assert.equal(hops.sprite.frameCount, 2);
    assert.equal(hops.sprite.frameWidth, 887);
    assert.equal(hops.sprite.frameHeight, 887);
    assert.equal(hops.sprite.src,
      "https://assets.test/workouts/vertical-hopps/woman-vertical-hopps.png");
    const crunches = rows.find((row) => row.id === "knee-crunches");
    assert.deepEqual(crunches.primaryMuscles, ["Abdominals"]);
    assert.equal(crunches.sprite.frameCount, 2);
    assert.equal(crunches.sprite.duration, 1600);
    assert.equal(crunches.sprite.src,
      "https://assets.test/workouts/knee-crunches/woman-knee-crunches.png");
    const core = await (await request(db, query + "&muscle=Core")).json();
    assert.deepEqual(core.map((row) => row.id), ["knee-crunches", "plank"]);
    const plank = core.find((row) => row.id === "plank");
    assert.deepEqual(plank.primaryMuscles, ["Abdominals", "Obliques"]);
    assert.equal(plank.sprite.frameCount, 1);
    assert.equal(plank.sprite.frameWidth, 1774);
    assert.equal(plank.sprite.frameHeight, 887);
    assert.equal(plank.sprite.loop, false);
    assert.equal(plank.sprite.src, "https://assets.test/workouts/plank/woman-plank.png");
    assert.equal((await (await request(db, query + "&q=QUADRICEPS&equipment=Bodyweight")).json()).length, 5);
    assert.equal((await (await request(db, query + "&difficulty=Advanced")).json()).length, 0);
    assert.equal((await request(db, "/exercises?profileId=member-1", "GET", undefined, "user-2")).status, 404);
    assert.equal((await request(db, query + "../invalid")).status, 400);
    assert.equal((await request(db, "/exercises/air-squats/favorite", "PUT", {
      profileId: "owner:user-1", favorite: "true",
    })).status, 400);
    const favorite = { profileId: "owner:user-1", favorite: true };
    assert.equal((await request(db, "/exercises/air-squats/favorite", "PUT", favorite)).status, 200);
    assert.equal((await (await request(db, query)).json())[0].favorite, true);
    assert.equal((await (await request(db, "/exercises?profileId=member-1")).json())[0].favorite, false);
    await request(db, "/exercises/air-squats/favorite", "PUT", { ...favorite, favorite: false });
    assert.equal((await (await request(db, query)).json())[0].favorite, false);
  } finally { sql.close(); }
});

test("plans save exercises atomically, prevent duplicates, and enforce owner and profile isolation", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member-1','user-1','Sarah')");
    const draft = { profileId: "member-1", name: "Leg day", exerciseId: "air-squats" };
    for (const invalid of [{ ...draft, name: " " }, { ...draft, exerciseId: "missing" }]) {
      assert.equal((await request(db, "/plans", "POST", invalid)).status, 400);
    }
    assert.equal((await request(db, "/plans", "POST", draft, "user-2")).status, 404);
    const created = await (await request(db, "/plans", "POST", draft)).json();
    const saved = await (await request(db, "/plans?profileId=member-1")).json();
    assert.deepEqual(saved[0].exercises, [{ id: "air-squats", name: "Air Squats",
      sets: null, reps: null, workSeconds: null, restSeconds: 0 }]);
    const path = `/plans/${created.id}/exercises`;
    assert.equal((await request(db, path, "POST", draft)).status, 200);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM plan_exercises").get().n, 1);
    assert.equal((await request(db, path, "POST", { ...draft, profileId: "owner:user-1" })).status, 404);
    assert.equal((await request(db, path, "POST", { ...draft, profileId: "owner:user-2" }, "user-2")).status, 404);
    await request(db, "/exercises/air-squats/favorite", "PUT", {
      profileId: "member-1", favorite: true,
    });
    const deleted = await profileRequest(new Request("https://api.test/api/profiles/member-1", {
      method: "DELETE",
    }), db, "user-1");
    assert.equal(deleted.status, 200);
    for (const table of ["workout_plans", "plan_exercises", "exercise_favorites"]) {
      assert.equal(sql.prepare(`SELECT count(*) AS n FROM ${table}`).get().n, 0);
    }
    sql.exec(`CREATE TRIGGER reject_exercise BEFORE INSERT ON plan_exercises
      BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END`);
    await assert.rejects(() => request(db, "/plans", "POST", {
      ...draft, profileId: "owner:user-1",
    }));
    assert.equal(sql.prepare("SELECT count(*) AS n FROM workout_plans").get().n, 0);
  } finally { sql.close(); }
});
