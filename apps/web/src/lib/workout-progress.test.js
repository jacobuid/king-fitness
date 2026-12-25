import { test } from "node:test";
import assert from "node:assert/strict";
import { getWorkoutProgress } from "./workout-progress.js";
import { advanceWorkout, createWorkoutRun, workoutReducer } from "./workout-runner.js";

const mixed = { id: "progress", exercises: [
  { id: "first", sets: 1, workSeconds: 40, restSeconds: 20 },
  { id: "second", sets: 1, workSeconds: null, restSeconds: 0 },
] };

test("timed work and rest fill separate portions while retaining exercise boundaries", () => {
  let state = createWorkoutRun(mixed, 0, 0);
  let progress = getWorkoutProgress(state, 20000);
  assert.equal(progress.percentage, 16);
  assert.equal(progress.segments[0].workShare, 2 / 3);
  assert.deepEqual(progress.boundaries, [{ id: "first", position: 50 }]);
  state = advanceWorkout(state, 40000);
  progress = getWorkoutProgress(state, 50000);
  assert.equal(progress.percentage, 41);
  assert.ok(Math.abs(progress.segments[0].fill - 5 / 6) < 1e-10);
  state = advanceWorkout(state, 60000);
  assert.equal(getWorkoutProgress(state, 60000).percentage, 50);
});

test("paused rest freezes its fill and restarting the set clears that set's work and rest", () => {
  let state = advanceWorkout(createWorkoutRun(mixed, 0, 0), 40000);
  state = workoutReducer(state, { type: "pause", now: 50000 });
  assert.deepEqual(getWorkoutProgress(state, 50000), getWorkoutProgress(state, 900000));
  state = workoutReducer(state, { type: "restart-set", now: 51000 });
  assert.equal(getWorkoutProgress(state, 51000).percentage, 0);
});

test("final rest fills maroon to one hundred percent and stays there until confirmed", () => {
  let state = createWorkoutRun({ id: "last", exercises: [
    { id: "plank", sets: 2, workSeconds: 10, restSeconds: 10 },
  ] }, 0, 0);
  state = advanceWorkout(state, 25000);
  const progress = getWorkoutProgress(state, 25000);
  assert.equal(progress.percentage, 66);
  assert.equal(progress.segments[0].lastExercise, true);
  assert.deepEqual(progress.boundaries, []);
  state = advanceWorkout(state, 30000);
  assert.equal(getWorkoutProgress(state, 30000).percentage, 83);
  state = advanceWorkout(state, 40000);
  assert.equal(state.phase, "rest");
  assert.equal(getWorkoutProgress(state, 40000).percentage, 100);
  state = workoutReducer(state, { type: "pause", now: 41000 });
  assert.equal(getWorkoutProgress(state, 999999).percentage, 100);
  state = workoutReducer(state, { type: "resume", now: 42000 });
  state = advanceWorkout(state, 42000);
  assert.equal(getWorkoutProgress(state, 42000).percentage, 100);
  state = workoutReducer(state, { type: "complete", now: 43000 });
  assert.equal(state.phase, "complete");
});

test("untimed work waits for checkoff and Continue finishes the skipped rest portion", () => {
  let state = createWorkoutRun({ ...mixed, exercises: [
    { id: "manual", sets: 1, workSeconds: null, restSeconds: 30 }, mixed.exercises[1],
  ] }, 0, 0);
  assert.equal(getWorkoutProgress(state, 50000).percentage, 0);
  state = workoutReducer(state, { type: "complete", now: 51000 });
  assert.equal(getWorkoutProgress(state, 51000).percentage, 33);
  assert.equal(getWorkoutProgress(state, 66000).percentage, 41);
  state = workoutReducer(state, { type: "continue", now: 66000 });
  assert.equal(getWorkoutProgress(state, 66000).percentage, 50);
});

test("rest gets half the visual space of work even when its timer is longer", () => {
  let state = createWorkoutRun({ ...mixed, exercises: [
    { id: "short-work", sets: 1, workSeconds: 10, restSeconds: 90 }, mixed.exercises[1],
  ] }, 0, 0);
  assert.equal(getWorkoutProgress(state, 0).segments[0].workShare, 2 / 3);
  state = advanceWorkout(state, 10000);
  assert.equal(getWorkoutProgress(state, 10000).percentage, 33);
  assert.equal(getWorkoutProgress(state, 55000).percentage, 41);
});
