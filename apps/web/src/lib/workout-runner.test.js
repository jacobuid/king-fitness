import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advanceWorkout, createWorkoutRun as createWithPreparation, elapsedSeconds, estimateLabel,
  remainingSeconds, workoutEstimate, workoutReducer,
} from "./workout-runner.js";

// Interval tests isolate set/rest behavior; preparation has its own boundary test.
const createWorkoutRun = (workout, now) => createWithPreparation(workout, now, 0);

const session = { id: "run-1", name: "Mixed routine", exercises: [
  { id: "plank", sets: 2, reps: null, workSeconds: 2, restSeconds: 1 },
  { id: "squats", sets: 2, reps: 5, workSeconds: null, restSeconds: 1 },
  { id: "stretch", sets: null, reps: null, workSeconds: null, restSeconds: 0 },
] };

test("restarting a paused workout resets progress, elapsed time, and its preparation countdown", () => {
  let state = advanceWorkout(createWithPreparation(session, 0), 8500);
  assert.equal(state.set, 2);
  state = workoutReducer(state, { type: "pause", now: 8500 });
  state = workoutReducer(state, { type: "restart-workout", now: 10000 });
  assert.equal(state.session.id, session.id);
  assert.equal(state.index, 0);
  assert.equal(state.set, 1);
  assert.equal(state.phase, "preparing");
  assert.equal(state.deadline, 15000);
  assert.equal(state.pausedAt, null);
  assert.equal(elapsedSeconds(state, 10000), 0);
  assert.deepEqual(state.stats, { exercises: 0, sets: 0, reps: 0 });
});

test("restarting a set during rest preserves earlier exercises without double-counting reps", () => {
  let state = advanceWorkout(createWorkoutRun(session, 0), 5000);
  state = workoutReducer(state, { type: "complete", now: 5000 });
  state = advanceWorkout(state, 6000);
  state = workoutReducer(state, { type: "complete", now: 6100 });
  assert.equal(state.phase, "rest");
  state = workoutReducer(state, { type: "pause", now: 6200 });
  state = workoutReducer(state, { type: "restart-set", now: 7000 });
  assert.equal(state.index, 1);
  assert.equal(state.set, 1);
  assert.equal(state.phase, "work");
  assert.equal(state.pausedAt, null);
  assert.equal(elapsedSeconds(state, 7000), 6);
  assert.deepEqual(state.stats, { exercises: 1, sets: 2, reps: 0 });
  state = workoutReducer(state, { type: "complete", now: 7100 });
  assert.deepEqual(state.stats, { exercises: 1, sets: 3, reps: 5 });
});

test("restarting the last set undoes the exercise completion recorded before its rest", () => {
  let state = advanceWorkout(createWorkoutRun(session, 0), 5000);
  state = workoutReducer(state, { type: "complete", now: 5000 });
  state = workoutReducer(state, { type: "pause", now: 5100 });
  state = workoutReducer(state, { type: "restart-set", now: 6000 });
  assert.equal(state.index, 0);
  assert.equal(state.set, 2);
  assert.equal(state.deadline, 8000);
  assert.deepEqual(state.stats, { exercises: 0, sets: 1, reps: 0 });
  state = advanceWorkout(state, 8000);
  state = workoutReducer(state, { type: "complete", now: 8100 });
  assert.deepEqual(state.stats, { exercises: 1, sets: 2, reps: 0 });
});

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
  assert.equal(state.phase, "rest");
  assert.equal(state.stats.sets, 2);
  assert.equal(remainingSeconds(state, 5000), 1);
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
  assert.equal(state.phase, "work");
  assert.equal(state.index, 1);
  assert.equal(state.stats.sets, 2);
  assert.equal(state.stats.exercises, 1);
  assert.equal(advanceWorkout(state, 200000), state);
});

test("timed sets without rest auto-start, while reps-only sets wait for their checkoff", () => {
  let state = createWorkoutRun({ ...session, exercises: [
    { id: "one", sets: 3, reps: 10, workSeconds: 1, restSeconds: 0 },
  ] }, 0);
  state = advanceWorkout(state, 3000);
  assert.equal(state.phase, "complete");
  assert.deepEqual(state.stats, { exercises: 1, sets: 3, reps: 30 });
  let manual = createWorkoutRun({ ...session, exercises: [
    { id: "two", sets: null, reps: 15, workSeconds: null, restSeconds: 0 },
  ] }, 0);
  assert.equal(advanceWorkout(manual, 100000), manual);
  manual = workoutReducer(manual, { type: "complete", now: 5000 });
  assert.deepEqual(manual.stats, { exercises: 1, sets: 1, reps: 15 });
});

test("timed exercises advance automatically but the workout's final rest waits for completion", () => {
  let state = createWithPreparation({ ...session, exercises: [
    { id: "first", sets: 1, reps: 4, workSeconds: 2, restSeconds: 3 },
    { id: "second", sets: 1, reps: null, workSeconds: 1, restSeconds: 99 },
  ] }, 0);
  state = advanceWorkout(state, 7000);
  assert.equal(state.phase, "rest");
  assert.equal(state.deadline, 10000);
  assert.deepEqual(state.stats, { exercises: 1, sets: 1, reps: 4 });
  state = advanceWorkout(state, 10000);
  assert.equal(state.index, 1);
  assert.equal(state.phase, "preparing");
  assert.equal(state.deadline, 15000);
  state = advanceWorkout(state, 16000);
  assert.equal(state.phase, "rest");
  assert.equal(state.deadline, 115000);
  assert.deepEqual(state.stats, { exercises: 2, sets: 2, reps: 4 });
  state = advanceWorkout(state, 115000);
  assert.equal(state.phase, "rest");
  assert.equal(state.deadline, null);
  assert.equal(remainingSeconds(state, 115000), 0);
  assert.equal(advanceWorkout(state, 999999), state);
  state = workoutReducer(state, { type: "complete", now: 116000 });
  assert.equal(state.phase, "complete");
  assert.equal(state.endedAt, 116000);
  assert.deepEqual(state.stats, { exercises: 2, sets: 2, reps: 4 });
});

test("estimates account for rest between sets and exercises without inventing rep durations", () => {
  assert.deepEqual(workoutEstimate(session.exercises), { seconds: 13, selfPaced: true });
  assert.equal(estimateLabel(session.exercises), "At least 00:13");
  assert.equal(estimateLabel([{ sets: 1, workSeconds: null, restSeconds: 0 }]), "Self-paced");
  assert.equal(workoutEstimate([{ sets: 1, workSeconds: 10, restSeconds: 5 }]).seconds, 20);
  assert.throws(() => createWorkoutRun({ ...session, exercises: [] }, 0));
});

test("timed exercises prepare for five seconds without consuming work time or counting a set", () => {
  let state = createWithPreparation(session, 0);
  assert.equal(state.phase, "preparing");
  assert.equal(remainingSeconds(state, 0), 5);
  state = advanceWorkout(state, 1999);
  assert.equal(remainingSeconds(state, 1999), 4);
  state = workoutReducer(state, { type: "pause", now: 2000 });
  assert.equal(remainingSeconds(state, 99999), 3);
  state = workoutReducer(state, { type: "resume", now: 10000 });
  state = advanceWorkout(state, 12999);
  assert.equal(state.phase, "preparing");
  assert.equal(state.stats.sets, 0);
  state = advanceWorkout(state, 13000);
  assert.equal(state.phase, "work");
  assert.equal(remainingSeconds(state, 13000), 2);
  state = advanceWorkout(state, 16000);
  assert.equal(state.phase, "work");
  assert.equal(state.set, 2);
  assert.equal(remainingSeconds(state, 16000), 2);
  const manual = createWithPreparation({ ...session, exercises: [session.exercises[1]] }, 0);
  assert.equal(manual.phase, "work");
  assert.equal(manual.deadline, null);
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

test("Complete ends a timed set early, advances normally, and does not skip a just-started set", () => {
  let state = createWorkoutRun({ ...session, exercises: [
    { id: "plank", sets: 2, reps: null, workSeconds: 30, restSeconds: 10 },
  ] }, 0);
  state = workoutReducer(state, { type: "complete", now: 5000 });
  assert.equal(state.phase, "rest");
  assert.equal(state.stats.sets, 1);
  assert.equal(state.deadline, 15000);
  assert.equal(workoutReducer(state, { type: "complete", now: 6000 }), state);
  state = advanceWorkout(state, 15000);
  state = workoutReducer(state, { type: "complete", now: 20000 });
  assert.equal(state.phase, "rest");
  state = workoutReducer(state, { type: "continue", now: 20000 });
  assert.equal(state.phase, "complete");
  assert.deepEqual(state.stats, { exercises: 1, sets: 2, reps: 0 });
  assert.equal(elapsedSeconds(state, 999999), 20);
  const automatic = createWorkoutRun({ ...session, exercises: [
    { id: "plank", sets: 2, reps: null, workSeconds: 2, restSeconds: 0 },
  ] }, 0);
  const boundary = workoutReducer(automatic, { type: "complete", now: 2000 });
  assert.equal(boundary.phase, "work");
  assert.equal(boundary.set, 2);
  assert.equal(boundary.stats.sets, 1);
});

test("Continue skips rest with a five-second lead-in and keeps the next set number", () => {
  let state = createWithPreparation({ ...session, exercises: [
    { id: "squats", sets: 2, reps: 10, workSeconds: null, restSeconds: 30 },
    { id: "plank", sets: 1, reps: null, workSeconds: 20, restSeconds: 0 },
  ] }, 0);
  state = workoutReducer(state, { type: "complete", now: 1000 });
  state = workoutReducer(state, { type: "continue", now: 2000 });
  assert.equal(state.phase, "preparing");
  assert.equal(state.set, 2);
  assert.equal(remainingSeconds(state, 2000), 5);
  assert.deepEqual(state.stats, { exercises: 0, sets: 1, reps: 10 });
  assert.equal(workoutReducer(state, { type: "continue", now: 2001 }), state);
  state = advanceWorkout(state, 7000);
  assert.equal(state.phase, "work");
  assert.equal(state.set, 2);
  assert.equal(state.deadline, null);
  state = workoutReducer(state, { type: "complete", now: 8000 });
  state = workoutReducer(state, { type: "continue", now: 9000 });
  assert.equal(state.index, 1);
  assert.equal(state.phase, "preparing");
  state = advanceWorkout(state, 14000);
  assert.equal(state.phase, "work");
  assert.equal(remainingSeconds(state, 14000), 20);
  assert.deepEqual(state.stats, { exercises: 1, sets: 2, reps: 20 });
});

test("Continue follows all three timed sets before advancing, even with stale pending metadata", () => {
  let state = createWithPreparation({ ...session, exercises: [
    { id: "plank", sets: 3, reps: null, workSeconds: 30, restSeconds: 20 },
    { id: "squats", sets: 1, reps: 10, workSeconds: null, restSeconds: 0 },
  ] }, 0);
  state = advanceWorkout(state, 5000);
  for (const [set, at] of [[2, 6000], [3, 12000]]) {
    state = workoutReducer(state, { type: "complete", now: at });
    assert.equal(state.phase, "rest");
    state = { ...state, pending: { index: 1, set: 1 } };
    state = workoutReducer(state, { type: "continue", now: at + 100 });
    assert.equal(state.phase, "preparing");
    assert.equal(state.index, 0);
    assert.equal(state.set, set);
    state = advanceWorkout(state, at + 5100);
    assert.equal(state.phase, "work");
    assert.equal(state.index, 0);
    assert.equal(state.set, set);
    assert.equal(remainingSeconds(state, at + 5100), 30);
  }
  state = workoutReducer(state, { type: "complete", now: 18000 });
  assert.equal(state.stats.sets, 3);
  assert.equal(state.phase, "rest");
  state = workoutReducer(state, { type: "continue", now: 18100 });
  assert.equal(state.index, 1);
  assert.equal(state.set, 1);
  state = advanceWorkout(state, 23100);
  assert.equal(state.phase, "work");
  assert.equal(state.deadline, null);
});
