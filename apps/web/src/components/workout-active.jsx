import React, { useState } from "react";
import { ChevronLeft, Pause, Play, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { formatDuration, remainingSeconds } from "@/lib/workout-runner";

export function WorkoutActive({ run, now, exercise, action, abandon, error }) {
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wasPaused, setWasPaused] = useState(false);
  const config = run.session.exercises[run.index];
  const resting = run.phase === "rest";
  const timed = resting || config.workSeconds != null;
  const paused = run.pausedAt !== null;
  const remaining = remainingSeconds(run, now);
  const done = run.phase === "exercise-done";
  const totalSets = run.session.exercises.reduce((sum, item) => sum + (item.sets ?? 1), 0);
  const progress = Math.round(run.stats.sets / totalSets * 100);
  const next = run.pending ? run.session.exercises[run.pending.index] : null;
  const fullDuration = resting ? config.restSeconds : config.workSeconds;
  const fraction = timed && fullDuration ? Math.max(0, 1 - remaining / fullDuration) : 0;

  function cancelLeave() {
    if (!wasPaused) action("resume");
    setLeaving(false);
  }

  return (
    <section className="workout-active" aria-label="Active workout">
      <header className="workout-active__header">
        <Button variant="ghost" size="icon" aria-label="Leave workout" onClick={() => {
          setWasPaused(paused);
          action("pause");
          setLeaving(true);
        }}><ChevronLeft aria-hidden="true" /></Button>
        <h1>Workout in progress</h1>
      </header>
      <div className="workout-active__progress">
        <div className="flex justify-between gap-3">
          <span>Exercise {run.index + 1} of {run.session.exercises.length}</span>
          <span>{progress}%</span>
        </div>
        <progress aria-label="Workout progress" value={progress} max={100} />
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2>{resting ? "Rest" : config.name}</h2>
        <span className="shrink-0 text-sm font-semibold">
          Set {resting && run.pending?.index === run.index ? run.pending.set : run.set} of {config.sets ?? 1}
        </span>
      </div>
      {exercise && <ExerciseIllustration key={config.id} exercise={exercise}
        animate playing={!resting && !paused && !done} className="workout-active__illustration" />}
      {!exercise && <p className="text-muted-foreground">Illustration unavailable.</p>}
      {!resting && exercise && <div className="workout-active__instructions">
        <p>{exercise.instructions?.[0]}</p>
        <details>
          <summary>Instructions &amp; proper form</summary>
          <ol>{exercise.instructions?.map((instruction) => <li key={instruction}>{instruction}</li>)}</ol>
          <ul>{exercise.formTips?.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </details>
      </div>}
      {timed ? <div className="workout-active__clock"
        style={{ "--timer-progress": `${fraction * 360}deg` }}>
        <div>
          <span className="workout-active__time" role="timer" aria-label={resting ? "Rest remaining" : "Work remaining"}>
            {formatDuration(remaining)}
          </span>
          <span>{paused ? "Paused" : done ? "Set complete" : resting ? "Resting" : "Working"}</span>
        </div>
      </div> : <div className="workout-active__target">
        {config.reps != null ? `${config.reps} Reps` : "Follow the instructions, then mark completed."}
      </div>}
      {timed && config.reps != null && !resting && <p className="text-center font-semibold">
        {config.reps} Reps
      </p>}
      {done || !timed ? <Button variant="primary-solid" disabled={paused}
        onClick={() => action("complete")}>
        {!done && run.set < (config.sets ?? 1) ? "Next Set" :
          config.reps == null && config.sets == null && config.workSeconds == null ? "Completed" : "Complete"}
      </Button> : null}
      {!done && <Button variant={timed ? "primary-solid" : "secondary"}
        onClick={() => action(paused ? "resume" : "pause")}>
        {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        {paused ? "Resume" : "Pause"}
      </Button>}
      {done && paused && <Button variant="secondary" onClick={() => action("resume")}>Resume</Button>}
      {resting && next && <div className="workout-active__next">
        <Timer aria-hidden="true" />
        <span>Next: {next.name} · Set {run.pending.set} of {next.sets ?? 1}</span>
      </div>}
      {!resting && !done && config.restSeconds > 0 && <div className="workout-active__next">
        <Timer aria-hidden="true" />
        <span>Next: {run.set === (config.sets ?? 1) && run.index === run.session.exercises.length - 1
          ? "Workout complete" : `Rest · ${formatDuration(config.restSeconds)}`}</span>
      </div>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <ConfirmDialog open={leaving} onOpenChange={(open) => { if (!open) cancelLeave(); }}
        title="Leave this workout?" confirmLabel="Leave workout" busy={busy} busyLabel="Leaving…"
        onConfirm={async () => {
          setBusy(true);
          await abandon();
          setBusy(false);
        }}>
        This workout will not be saved to Progress. Cancel to resume where you left off.
      </ConfirmDialog>
    </section>
  );
}
