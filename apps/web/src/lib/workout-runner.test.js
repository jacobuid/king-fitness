import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceWorkout, createWorkoutRun, elapsedSeconds, estimateLabel,
  remainingSeconds, workoutEstimate, workoutReducer,
} from "./workout-runner.js";

const session = { id: "run-1", name: "Mixed routine", exercises: [
  { id: "plank", sets: 2, reps: null, workSeconds: 2, restSeconds: 1 },
  { id: "squats", sets: 2, reps: 5, workSeconds: null, restSeconds: 1 },
  { id: "stretch", sets: null, reps: null, workSeconds: null, restSeconds: 0 },
] };

test("guided workout automatically advances timed sets and rests, then checks off manual exercises", () => {
  let state = createWorkoutRun(session, 0);
  assert.equal(remainingSeconds(state, 0), 2);
  state = advanceWorkout(state, 2000);
  assert.equal(state.phase, "rest");
  assert.equal(state.stats.sets, 1);
  state = advanceWorkout(state, 3000);
  assert.equal(state.phase, "work");
  assert.equal(state.set, 2);
  state = advanceWorkout(state, 5000);
  assert.equal(state.phase, "exercise-done");
  assert.equal(state.stats.sets, 2);
  assert.equal(remainingSeconds(state, 5000), 0);
  state = workoutReducer(state, { type: "complete", now: 5000 });
  assert.equal(state.phase, "rest");
  assert.equal(state.stats.exercises, 1);
  state = advanceWorkout(state, 6000);
  assert.equal(state.index, 1);
  assert.equal(state.deadline, null);
  state = workoutReducer(state, { type: "complete", now: 7000 });
  assert.equal(state.phase, "rest");
  state = advanceWorkout(state, 8000);
  assert.equal(state.set, 2);
  state = workoutReducer(state, { type: "complete", now: 9000 });
  state = advanceWorkout(state, 10000);
  assert.equal(state.index, 2);
  state = workoutReducer(state, { type: "complete", now: 11000 });
  assert.equal(state.phase, "complete");
  assert.deepEqual(state.stats, { exercises: 3, sets: 5, reps: 10 });
  assert.equal(elapsedSeconds(state, 999999), 11);
  assert.equal(workoutReducer(state, { type: "complete", now: 12000 }), state);
});

test("paused timers freeze and background catch-up preserves each interval exactly once", () => {
  let state = createWorkoutRun(session, 0);
  state = workoutReducer(state, { type: "pause", now: 500 });
  assert.equal(remainingSeconds(state, 100000), 2);
  assert.equal(elapsedSeconds(state, 100000), 0);
  assert.equal(advanceWorkout(state, 100000), state);
  assert.equal(workoutReducer(state, { type: "complete", now: 100000 }), state);
  state = workoutReducer(state, { type: "resume", now: 10000 });
  assert.equal(state.deadline, 11500);
  state = advanceWorkout(state, 100000);
  assert.equal(state.phase, "exercise-done");
  assert.equal(state.stats.sets, 2);
  assert.equal(state.stats.exercises, 0);
  assert.equal(advanceWorkout(state, 200000), state);
});

test("timed sets without rest auto-start, while reps-only sets wait for their checkoff", () => {
  let state = createWorkoutRun({ ...session, exercises: [
    { id: "one", sets: 3, reps: 10, workSeconds: 1, restSeconds: 0 },
  ] }, 0);
  state = advanceWorkout(state, 3000);
  assert.equal(state.phase, "exercise-done");
  assert.deepEqual(state.stats, { exercises: 0, sets: 3, reps: 30 });
  state = workoutReducer(state, { type: "complete", now: 3000 });
  assert.equal(state.phase, "complete");
  let manual = createWorkoutRun({ ...session, exercises: [
    { id: "two", sets: null, reps: 15, workSeconds: null, restSeconds: 0 },
  ] }, 0);
  assert.equal(advanceWorkout(manual, 100000), manual);
  manual = workoutReducer(manual, { type: "complete", now: 5000 });
  assert.deepEqual(manual.stats, { exercises: 1, sets: 1, reps: 15 });
});

test("estimates account for rest between sets and exercises without inventing rep durations", () => {
  assert.deepEqual(workoutEstimate(session.exercises), { seconds: 8, selfPaced: true });
  assert.equal(estimateLabel(session.exercises), "At least 00:08");
  assert.equal(estimateLabel([{ sets: 1, workSeconds: null, restSeconds: 0 }]), "Self-paced");
  assert.throws(() => createWorkoutRun({ ...session, exercises: [] }, 0));
});

test("restoring an already-saved result uses the server totals without repeating completion", () => {
  const state = workoutReducer(createWorkoutRun(session, 0), {
    type: "restore-completed", now: 200000,
    session: { ...session, durationSeconds: 15, exercisesCompleted: 3, setsCompleted: 5, repsCompleted: 10 },
  });
  assert.equal(state.phase, "complete");
  assert.equal(elapsedSeconds(state, 999999), 15);
  assert.deepEqual(state.stats, { exercises: 3, sets: 5, reps: 10 });
  assert.equal(advanceWorkout(state, 999999), state);
});
