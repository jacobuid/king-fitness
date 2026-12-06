export function formatDuration(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  const pad = (number) => String(number).padStart(2, "0");
  const minutes = Math.floor(value / 60) % 60;
  const remainder = value % 60;
  return value >= 3600
    ? `${pad(Math.floor(value / 3600))}:${pad(minutes)}:${pad(remainder)}`
    : `${pad(minutes)}:${pad(remainder)}`;
}

export function workoutEstimate(exercises) {
  let seconds = 0;
  let selfPaced = false;
  exercises.forEach((exercise, index) => {
    const sets = exercise.sets ?? 1;
    if (exercise.workSeconds == null) selfPaced = true;
    seconds += sets * (exercise.workSeconds ?? 0);
    seconds += (sets - 1 + (index < exercises.length - 1 ? 1 : 0)) * (exercise.restSeconds ?? 0);
  });
  return { seconds, selfPaced };
}

export function estimateLabel(exercises) {
  const { seconds, selfPaced } = workoutEstimate(exercises);
  if (!seconds) return "Self-paced";
  return `${selfPaced ? "At least " : "~ "}${formatDuration(seconds)}`;
}

function beginWork(state, index, set, at) {
  const seconds = state.session.exercises[index].workSeconds;
  return { ...state, index, set, phase: "work", pending: null,
    deadline: seconds == null ? null : at + seconds * 1000, remainingMs: null };
}

export function createWorkoutRun(session, now) {
  if (!session.exercises.length) throw new Error("Add at least one exercise before starting.");
  return beginWork({ session, startedAt: now, endedAt: null, pausedAt: null, pausedMs: 0,
    stats: { exercises: 0, sets: 0, reps: 0 } }, 0, 1, now);
}

function afterSet(state, at) {
  const exercise = state.session.exercises[state.index];
  const next = { ...state, stats: { ...state.stats,
    sets: state.stats.sets + 1, reps: state.stats.reps + (exercise.reps ?? 0) } };
  if (state.set >= (exercise.sets ?? 1)) {
    return { ...next, phase: "exercise-done", deadline: null, remainingMs: null };
  }
  if (exercise.restSeconds > 0) return {
    ...next, phase: "rest", deadline: at + exercise.restSeconds * 1000,
    pending: { index: state.index, set: state.set + 1 },
  };
  return beginWork(next, state.index, state.set + 1, at);
}

function afterExercise(state, at) {
  const next = { ...state, stats: { ...state.stats, exercises: state.stats.exercises + 1 } };
  if (state.index === state.session.exercises.length - 1) {
    return { ...next, phase: "complete", deadline: null, endedAt: at };
  }
  const rest = state.session.exercises[state.index].restSeconds;
  if (rest > 0) return { ...next, phase: "rest", deadline: at + rest * 1000,
    pending: { index: state.index + 1, set: 1 } };
  return beginWork(next, state.index + 1, 1, at);
}

export function advanceWorkout(state, now) {
  if (!state || state.pausedAt !== null || state.phase === "complete") return state;
  let next = state;
  for (let count = 0; count < 2000 && next.deadline !== null && now >= next.deadline; count++) {
    const at = next.deadline;
    next = next.phase === "rest"
      ? beginWork(next, next.pending.index, next.pending.set, at) : afterSet(next, at);
  }
  return next;
}

export function workoutReducer(state, action) {
  if (action.type === "restore-completed") {
    const session = action.session;
    return { ...createWorkoutRun(session, action.now - session.durationSeconds * 1000),
      phase: "complete", deadline: null, endedAt: action.now,
      stats: { exercises: session.exercisesCompleted, sets: session.setsCompleted, reps: session.repsCompleted } };
  }
  if (action.type === "start") return createWorkoutRun(action.session, action.now);
  if (action.type === "clear") return null;
  if (!state || state.phase === "complete") return state;
  if (action.type === "tick") return advanceWorkout(state, action.now);
  if (action.type === "pause") {
    const current = advanceWorkout(state, action.now);
    if (current.pausedAt !== null) return current;
    return { ...current, pausedAt: action.now,
      remainingMs: current.deadline === null ? null : Math.max(0, current.deadline - action.now),
      deadline: null };
  }
  if (action.type === "resume") {
    if (state.pausedAt === null) return state;
    return { ...state, pausedAt: null, pausedMs: state.pausedMs + action.now - state.pausedAt,
      deadline: state.remainingMs === null ? null : action.now + state.remainingMs };
  }
  if (state.pausedAt !== null) return state;
  if (action.type === "complete") {
    const current = advanceWorkout(state, action.now);
    if (current.phase === "exercise-done") return afterExercise(current, action.now);
    if (current.phase !== "work" || current.deadline !== null) return current;
    const next = afterSet(current, action.now);
    return next.phase === "exercise-done" ? afterExercise(next, action.now) : next;
  }
  return state;
}

export function elapsedSeconds(state, now) {
  return Math.max(0, Math.floor(((state.endedAt ?? state.pausedAt ?? now) -
    state.startedAt - state.pausedMs) / 1000));
}

export function remainingSeconds(state, now) {
  if (state.pausedAt !== null && state.remainingMs !== null) return Math.ceil(state.remainingMs / 1000);
  return state.deadline === null ? 0 : Math.max(0, Math.ceil((state.deadline - now) / 1000));
}
