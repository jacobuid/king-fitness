import React, { useEffect, useState } from "react";
import { Pencil, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WorkoutSelection } from "@/components/workout-selection";
import { WorkoutActive } from "@/components/workout-active";
import { WorkoutCompleted } from "@/components/workout-completed";
import { useWorkouts } from "@/hooks/use-workouts";
import { useWorkoutSession } from "@/hooks/use-workout-session";
import { useExerciseLibrary } from "@/hooks/use-exercise-library";
import { useScreenWakeLock } from "@/hooks/use-screen-wake-lock";
import { useRestIllustration } from "@/hooks/use-rest-illustration";
import { useWorkoutTransition } from "@/hooks/use-workout-transition";
import { estimateLabel } from "@/lib/workout-runner";

export function StartWorkout({ profile, onActiveChange }) {
  const workouts = useWorkouts(profile);
  const library = useExerciseLibrary(profile);
  const session = useWorkoutSession(profile);
  const transition = useWorkoutTransition(session.action);
  const [selected, setSelected] = useState(null);
  const active = Boolean(session.run && session.run.phase !== "complete");
  const restIllustration = useRestIllustration(profile, active && session.ready);
  useScreenWakeLock(active && session.ready);
  useEffect(() => {
    onActiveChange(active);
    return () => onActiveChange(false);
  }, [active, onActiveChange]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(library.reload, 240000);
    return () => clearInterval(timer);
  }, [active, library.reload]);

  if (!session.ready) return <section className="workout-flow workout-flow--fixed-header">
    <h1 className="page-heading">Start workout</h1><p role="status">Restoring your workout…</p>
    {session.error && <div role="alert"><p>{session.error}</p>
      <Button variant="secondary" onClick={() => window.location.reload()}>Retry</Button>
    </div>}
  </section>;
  if (active) {
    const config = session.run.session.exercises[session.run.index];
    return <div ref={transition.container} className="workout-stage"
      aria-busy={transition.transitioning}>
      <WorkoutActive run={session.run} now={session.now} restIllustration={restIllustration}
        exercise={library.exercises.find((exercise) => exercise.id === config.id)}
        action={transition.advance} transitioning={transition.transitioning}
        abandon={session.abandon} error={session.error || library.error} />
    </div>;
  }
  if (session.run?.phase === "complete") return <div ref={transition.container}
    className="workout-stage" aria-busy={transition.transitioning}>
    <WorkoutCompleted session={session} onFinish={() => { session.finish(); setSelected(null); }} />
  </div>;
  return (
    <section className="workout-flow workout-flow--fixed-header workout-flow--start">
      <header className="page-heading">
        <h1>Start workout</h1><p>Choose a workout to get started.</p>
      </header>
      {selected ? <div className="workout-flow__ready-content workout-flow__ready-content--start">
        <article className="workout-flow__ready">
          <div className="workout-flow__ready-header">
            <h2>{selected.name}</h2>
            <Button variant="secondary" size="sm" className="workout-flow__change"
              aria-label="Change workout" disabled={session.starting}
              onClick={() => setSelected(null)}>
              <Pencil aria-hidden="true" />Change
            </Button>
          </div>
          {selected.description && <p>{selected.description}</p>}
          <p className="min-w-0 truncate" title={selected.exercises.map((item) => item.name).join(", ")}>
            {selected.exercises.map((item) => item.name).join(", ") || "No exercises added yet."}
          </p>
          <div className="workout-flow__ready-stats">
            <span>{selected.exercises.length} {selected.exercises.length === 1 ? "exercise" : "exercises"}</span>
            <span>{estimateLabel(selected.exercises)}</span>
          </div>
        </article>
        {!selected.exercises.length && <p role="status">
          Add at least one exercise before starting this workout.
        </p>}
        <Button variant="ghost" className="workout-flow__start" disabled={session.starting ||
          !selected.exercises.length || library.loading || Boolean(library.error)}
          onClick={() => session.start(selected)}>
          <span>{session.starting ? "Starting…" : "START!"}</span><Play aria-hidden="true" fill="currentColor" />
        </Button>
        {library.error && <div role="alert"><p>{library.error}</p>
          <Button variant="secondary" onClick={library.reload}>Retry exercises</Button>
        </div>}
      </div> : <WorkoutSelection {...workouts} onSelect={setSelected} />}
      {session.error && <p role="alert" className="text-destructive">{session.error}</p>}
    </section>
  );
}
