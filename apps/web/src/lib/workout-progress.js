function intervalFraction(state, now, seconds) {
  if (!seconds) return 0;
  const remaining = state.pausedAt !== null ? state.remainingMs
    : state.deadline === null ? seconds * 1000 : state.deadline - now;
  return Math.max(0, Math.min(1, 1 - remaining / (seconds * 1000)));
}

export function getWorkoutProgress(state, now) {
  const exercises = state.session.exercises;
  const totalSets = exercises.reduce((sum, exercise) => sum + (exercise.sets ?? 1), 0);
  let boundary = 0;
  const boundaries = [];
  const segments = exercises.map((exercise, index) => {
    const sets = exercise.sets ?? 1;
    const lastExercise = index === exercises.length - 1;
    const hasRest = exercise.restSeconds > 0 && (sets > 1 || !lastExercise);
    // Preserve each set's space. Timed work/rest split it by duration; untimed
    // work/rest get equal portions without inventing a duration for repetitions.
    const workShare = !hasRest ? 1 : exercise.workSeconds != null
      ? exercise.workSeconds / (exercise.workSeconds + exercise.restSeconds) : 0.5;
    let filledSets = index < state.index || state.phase === "complete" ? sets : 0;
    if (index === state.index && state.phase !== "complete") {
      const currentShare = lastExercise && state.set === sets ? 1 : workShare;
      filledSets = state.set - 1;
      if (state.phase === "rest") {
        filledSets += workShare + (1 - workShare)
          * intervalFraction(state, now, exercise.restSeconds);
      } else if (state.phase === "work") {
        filledSets += currentShare * intervalFraction(state, now, exercise.workSeconds);
      } else if (state.phase === "exercise-done") filledSets += currentShare;
    }
    const width = sets / totalSets * 100;
    boundary += width;
    if (!lastExercise) boundaries.push({ id: exercise.id, position: boundary });
    return { id: exercise.id, width, sets, workShare, lastExercise,
      fill: Math.max(0, Math.min(1, filledSets / sets)) };
  });
  const filled = segments.reduce((sum, segment) => sum + segment.width * segment.fill, 0);
  return { segments, boundaries,
    percentage: state.phase === "complete" ? 100 : Math.min(99, Math.floor(filled + 1e-8)) };
}
