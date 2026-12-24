import React from "react";
import { Check, Clock, Dumbbell, Layers, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { elapsedSeconds, formatDuration } from "@/lib/workout-runner";

export function WorkoutCompleted({ session, onFinish }) {
  const { run, saving, saved, error, retrySave } = session;
  const metrics = [
    [Clock, "Total duration", formatDuration(elapsedSeconds(run, run.endedAt))],
    [Dumbbell, "Exercises completed", `${run.stats.exercises} / ${run.session.exercises.length}`],
    [Layers, "Sets completed", run.stats.sets],
    [Repeat2, "Total reps", run.stats.reps],
  ];
  return (
    <section className="workout-flow workout-flow--completed workout-flow--fixed-header"
      aria-label="Workout completed">
      <div className="workout-flow__completed-icon"><Check aria-hidden="true" strokeWidth={4} /></div>
      <h1 className="page-heading">Workout complete!</h1>
      <h2>{run.session.name}</h2>
      <div className="workout-flow__ready-content">
      <dl className="workout-flow__metrics">
        {metrics.map(([Icon, label, value]) => <div key={label}>
          <dt><Icon aria-hidden="true" />{label}</dt><dd>{value}</dd>
        </div>)}
      </dl>
      {saving && <p role="status">Saving to Progress…</p>}
      {saved && <p role="status" className="text-success">Saved to Progress.</p>}
      {error && <div role="alert"><p>{error}</p>
        <Button variant="secondary" disabled={saving} onClick={retrySave}>Retry saving</Button>
      </div>}
      <Button variant="primary-solid" disabled={!saved || saving} onClick={onFinish}>
        Finish Workout
      </Button>
      </div>
    </section>
  );
}
