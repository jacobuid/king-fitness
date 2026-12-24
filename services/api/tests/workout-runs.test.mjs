import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "./helpers/database.mjs";
import { workoutRunRequest } from "../src/workout-runs.ts";
import { exerciseRequest } from "../src/exercises.ts";
import { profileRequest } from "../src/profiles.ts";

const profileId = "owner:user-1";
function request(path, body, method = body ? "POST" : "GET") {
  return new Request(`https://api.test/api${path}`, {
    method, ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
async function create(db, exercises, selectedProfile = profileId) {
  const response = await exerciseRequest(request("/plans", {
    profileId: selectedProfile, name: "Strength", description: "My configured routine", exercises,
  }), db, "user-1", async () => "unused");
  return response.json();
}

test("workout starts require owned, nonempty routines and freeze their original configuration", async () => {
  const { db, sql } = database();
  try {
    const empty = await create(db, []);
    assert.equal((await workoutRunRequest(request("/workout-runs", {
      profileId, workoutId: empty.id,
    }), db, "user-1")).status, 400);
    const workout = await create(db, [
      { id: "plank", sets: 3, workSeconds: 30, restSeconds: 10 },
      { id: "air-squats", reps: 15 },
    ]);
    assert.equal((await workoutRunRequest(request("/workout-runs", {
      profileId: "owner:user-2", workoutId: workout.id,
    }), db, "user-2")).status, 404);
    const start = await workoutRunRequest(request("/workout-runs", {
      profileId, workoutId: workout.id,
    }), db, "user-1");
    assert.equal(start.status, 201);
    const run = await start.json();
    assert.equal(run.exercises[0].id, "plank");
    assert.equal(run.description, "My configured routine");
    const results = async () => (await workoutRunRequest(request(
      `/workout-results?profileId=${profileId}`), db, "user-1")).json();
    assert.equal((await results()).totals.workouts, 0);
    sql.prepare("UPDATE plan_exercises SET reps = 99 WHERE plan_id = ?").run(workout.id);
    sql.prepare("UPDATE workout_plans SET name = 'Changed' WHERE id = ?").run(workout.id);
    const path = `/workout-runs/${run.id}/complete`;
    const body = { profileId, durationSeconds: 1, exercisesCompleted: 2, setsCompleted: 4, repsCompleted: 15 };
    assert.equal((await workoutRunRequest(request(path, { ...body, repsCompleted: 99 }), db, "user-1")).status, 400);
    assert.equal((await workoutRunRequest(request(path, { ...body, durationSeconds: 9999 }), db, "user-1")).status, 400);
    assert.equal((await workoutRunRequest(request(path, {
      ...body, profileId: "owner:user-2",
    }), db, "user-2")).status, 404);
    const completed = await workoutRunRequest(request(path, body), db, "user-1");
    assert.equal(completed.status, 200);
    const first = await completed.json();
    assert.equal(first.name, "Strength");
    assert.equal(first.repsCompleted, 15);
    const retry = await (await workoutRunRequest(request(path, { ...body, durationSeconds: 3 }), db, "user-1")).json();
    assert.equal(retry.durationSeconds, first.durationSeconds);
    assert.deepEqual((await results()).totals, {
      workouts: 1, durationSeconds: 1, exercises: 2, sets: 4, reps: 15,
    });
    assert.equal((await results()).workouts.length, 1);
  } finally { sql.close(); }
});

test("abandoned sessions do not enter Progress, and deleting a member removes their workout history", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member','user-1','Member')");
    const workout = await create(db, [{ id: "plank" }], "member");
    const run = await (await workoutRunRequest(request("/workout-runs", {
      profileId: "member", workoutId: workout.id,
    }), db, "user-1")).json();
    assert.equal((await workoutRunRequest(request(`/workout-runs/${run.id}/abandon`, {
      profileId: "member",
    }), db, "user-1")).status, 200);
    assert.equal((await workoutRunRequest(request(`/workout-runs/${run.id}/complete`, {
      profileId: "member", durationSeconds: 0, exercisesCompleted: 1, setsCompleted: 1, repsCompleted: 0,
    }), db, "user-1")).status, 409);
    const history = await (await workoutRunRequest(request("/workout-results?profileId=member"), db, "user-1")).json();
    assert.equal(history.totals.workouts, 0);
    await profileRequest(request("/profiles/member", {}, "DELETE"), db, "user-1");
    assert.equal(sql.prepare("SELECT count(*) AS n FROM workout_runs").get().n, 0);
  } finally { sql.close(); }
});

test("deleting a workout enforces ownership, rolls back failures, and preserves completed Progress", async () => {
  const { db, sql } = database();
  try {
    sql.exec("INSERT INTO profiles(id,user_id,name) VALUES('member','user-1','Member')");
    const workout = await create(db, [{ id: "plank" }]);
    const run = await (await workoutRunRequest(request("/workout-runs", {
      profileId, workoutId: workout.id,
    }), db, "user-1")).json();
    await workoutRunRequest(request(`/workout-runs/${run.id}/complete`, {
      profileId, durationSeconds: 0, exercisesCompleted: 1, setsCompleted: 1, repsCompleted: 0,
    }), db, "user-1");
    const remove = (selectedProfile = profileId, userId = "user-1") => exerciseRequest(
      request(`/plans/${workout.id}`, { profileId: selectedProfile }, "DELETE"), db, userId, async () => "unused");
    assert.equal((await remove("owner:user-2", "user-2")).status, 404);
    assert.equal((await remove("member")).status, 404);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM plan_exercises").get().n, 1);
    sql.exec(`CREATE TRIGGER prevent_workout_delete BEFORE DELETE ON workout_plans
      BEGIN SELECT RAISE(ABORT, 'Simulated failure'); END`);
    await assert.rejects(() => remove());
    assert.equal(sql.prepare("SELECT count(*) AS n FROM plan_exercises").get().n, 1);
    sql.exec("DROP TRIGGER prevent_workout_delete");
    assert.equal((await remove()).status, 200);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM plan_exercises").get().n, 0);
    assert.equal(sql.prepare("SELECT count(*) AS n FROM workout_plans").get().n, 0);
    assert.equal((await remove()).status, 404);
    const history = await (await workoutRunRequest(request(
      `/workout-results?profileId=${profileId}`), db, "user-1")).json();
    assert.equal(history.totals.workouts, 1);
    assert.equal(history.workouts[0].name, "Strength");
    assert.equal(history.workouts[0].exercises[0].id, "plank");
  } finally { sql.close(); }
});
