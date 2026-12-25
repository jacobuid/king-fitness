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
  exercises.forEach((exercise) => {
    const sets = exercise.sets ?? 1;
    if (exercise.workSeconds == null) selfPaced = true;
    else seconds += 5;
    seconds += sets * (exercise.workSeconds ?? 0);
    seconds += sets * (exercise.restSeconds ?? 0);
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

function prepareWork(state, index, set, at, seconds = 5) {
  return { ...state, index, set, phase: "preparing", pending: null,
    deadline: at + seconds * 1000, remainingMs: null };
}

export function nextWorkoutTarget(state) {
  const exercises = state.session.exercises;
  const previousSets = exercises.slice(0, state.index)
    .reduce((sum, exercise) => sum + (exercise.sets ?? 1), 0);
  const completedSets = state.stats.sets - previousSets;
  const totalSets = exercises[state.index].sets ?? 1;
  if (completedSets < totalSets) return { index: state.index, set: completedSets + 1 };
  return state.index + 1 < exercises.length ? { index: state.index + 1, set: 1 } : null;
}

function beginExercise(state, index, at) {
  const preparation = state.preparationSeconds ?? 5;
  if (state.session.exercises[index].workSeconds != null && preparation > 0) {
    return prepareWork(state, index, 1, at, preparation);
  }
  return beginWork(state, index, 1, at);
}

export function createWorkoutRun(session, now, preparationSeconds = 5) {
  if (!session.exercises.length) throw new Error("Add at least one exercise before starting.");
  return beginExercise({ session, preparationSeconds, startedAt: now, endedAt: null,
    pausedAt: null, pausedMs: 0, stats: { exercises: 0, sets: 0, reps: 0 } }, 0, now);
}

function restartSet(state, now) {
  const earlier = state.session.exercises.slice(0, state.index);
  const exercise = state.session.exercises[state.index];
  const next = { ...state, pausedAt: null, endedAt: null,
    pausedMs: state.pausedMs + (state.pausedAt === null ? 0 : now - state.pausedAt),
    stats: {
      exercises: state.index,
      sets: earlier.reduce((sum, item) => sum + (item.sets ?? 1), 0) + state.set - 1,
      reps: earlier.reduce((sum, item) => sum + (item.sets ?? 1) * (item.reps ?? 0), 0)
        + (state.set - 1) * (exercise.reps ?? 0),
    },
  };
  const preparation = state.preparationSeconds ?? 5;
  return exercise.workSeconds != null && preparation > 0
    ? prepareWork(next, state.index, state.set, now, preparation)
    : beginWork(next, state.index, state.set, now);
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
  const lastExercise = state.index === state.session.exercises.length - 1;
  const rest = state.session.exercises[state.index].restSeconds;
  if (rest > 0) return { ...next, phase: "rest", deadline: at + rest * 1000,
    pending: lastExercise ? null : { index: state.index + 1, set: 1 } };
  if (lastExercise) {
    return { ...next, phase: "complete", deadline: null, endedAt: at };
  }
  return beginExercise(next, state.index + 1, at);
}

export function advanceWorkout(state, now) {
  if (!state || state.pausedAt !== null || state.phase === "complete") return state;
  let next = state;
  // Resume older saved sessions that stopped at zero awaiting a manual checkoff.
  if (next.phase === "exercise-done" &&
    next.session.exercises[next.index].workSeconds != null) next = afterExercise(next, now);
  for (let count = 0; count < 2000 && next.deadline !== null && now >= next.deadline; count++) {
    const at = next.deadline;
    if (next.phase === "preparing") {
      const target = nextWorkoutTarget(next);
      next = beginWork(next, next.index,
        target?.index === next.index ? target.set : next.set, at);
    }
    else if (next.phase === "rest") {
      const target = nextWorkoutTarget(next);
      if (!target) return { ...next, deadline: null, remainingMs: 0, pending: null };
      next = target.index !== next.index ? beginExercise(next, target.index, at)
        : beginWork(next, target.index, target.set, at);
    } else {
      const finished = afterSet(next, at);
      next = finished.phase === "exercise-done" ? afterExercise(finished, at) : finished;
    }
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
  if (action.type === "restart-workout") {
    return createWorkoutRun(state.session, action.now, state.preparationSeconds ?? 5);
  }
  if (action.type === "restart-set") return restartSet(state, action.now);
  if (action.type === "tick") return advanceWorkout(state, action.now);
  if (action.type === "pause") {
    const current = advanceWorkout(state, action.now);
    if (current.pausedAt !== null) return current;
    return { ...current, pausedAt: action.now,
      remainingMs: current.deadline === null ? current.remainingMs
        : Math.max(0, current.deadline - action.now),
      deadline: null };
  }
  if (action.type === "resume") {
    if (state.pausedAt === null) return state;
    return { ...state, pausedAt: null, pausedMs: state.pausedMs + action.now - state.pausedAt,
      deadline: state.remainingMs === null ? null : action.now + state.remainingMs };
  }
  if (state.pausedAt !== null) return state;
  if (action.type === "continue" || (action.type === "complete" && state.phase === "rest" &&
    !nextWorkoutTarget(state))) {
    if (state.phase !== "rest") return state;
    const current = advanceWorkout(state, action.now);
    if (current.phase !== "rest" || current.index !== state.index ||
      current.stats.sets !== state.stats.sets) return current;
    const target = nextWorkoutTarget(current);
    if (!target) return { ...current, phase: "complete", deadline: null,
      remainingMs: null, pending: null, endedAt: action.now };
    return prepareWork(current, target.index, target.set, action.now);
  }
  if (action.type === "complete") {
    if (!["work", "exercise-done"].includes(state.phase)) return state;
    const current = advanceWorkout(state, action.now);
    if (current.phase === "exercise-done") return afterExercise(current, action.now);
    if (current.phase !== "work" || current.index !== state.index || current.set !== state.set) return current;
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
