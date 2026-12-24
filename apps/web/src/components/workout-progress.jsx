import React, { useEffect, useState } from "react";
import { Clock, Dumbbell, Layers, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { formatDuration } from "@/lib/workout-runner";

export function WorkoutProgress({ profile }) {
  const api = useApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setError("");
    api(`/api/workout-results?${new URLSearchParams({ profileId: profile.id })}`)
      .then((result) => { if (active) setData(result); })
      .catch((failure) => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [api, profile.id, revision]);
  return (
    <section className="workout-flow workout-flow--progress" aria-label="Workout progress history">
      <h1 className="page-heading">Progress</h1>
      {error && <div role="alert"><p>{error}</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
      </div>}
      {!data && !error && <p role="status">Loading your progress…</p>}
      {data && <>
        <p>{data.totals.workouts} {data.totals.workouts === 1 ? "workout completed" : "workouts completed"}</p>
        <dl className="workout-flow__metrics workout-flow__metrics--summary">
          {[[Clock, "Total time", formatDuration(data.totals.durationSeconds)],
            [Dumbbell, "Exercises", data.totals.exercises],
            [Layers, "Sets", data.totals.sets], [Repeat2, "Reps", data.totals.reps]]
            .map(([Icon, label, value]) => <div key={label}>
              <dt><Icon aria-hidden="true" />{label}</dt><dd>{value}</dd>
            </div>)}
        </dl>
        <h2 className="page-heading">Completed workouts</h2>
        <div className="workout-flow__results" role="region" aria-label="Completed workouts"
          tabIndex={0}>
        {!data.workouts.length && <p className="text-muted-foreground">
          Finish a workout to see your results here.
        </p>}
          {data.workouts.map((workout) => <article className="workout-flow__history" key={workout.id}>
            <h3><time dateTime={new Date(workout.completedAt).toISOString()}>
              {new Date(workout.completedAt).toLocaleString(undefined, {
                month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
              })}
            </time></h3>
            <p className="workout-flow__history-name">{workout.name}</p>
            <p>{formatDuration(workout.durationSeconds)} · {workout.exercisesCompleted} exercises
              {` · ${workout.setsCompleted} sets · ${workout.repsCompleted} reps`}</p>
          </article>)}
        </div>
      </>}
    </section>
  );
}
