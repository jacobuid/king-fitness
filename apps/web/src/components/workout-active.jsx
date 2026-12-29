import React, { useState } from "react";
import { EllipsisVertical, Hexagon, Info, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { formatDuration, nextWorkoutTarget, remainingSeconds } from "@/lib/workout-runner";
import { getWorkoutProgress } from "@/lib/workout-progress";

const workoutCommands = {
  "restart-workout": {
    title: "Restart workout?", label: "Restart Workout",
    message: "Start again from the first exercise. Current workout progress and elapsed time will reset.",
  },
  "restart-set": {
    title: "Restart set?", label: "Restart Set",
    message: "Restart the current set from the beginning. Earlier sets and exercises stay completed.",
  },
  end: {
    title: "End workout?", label: "End Workout",
    message: "This workout will not be saved to Progress. Cancel to return to the paused workout.",
  },
};

export function WorkoutActive({
  run, now, exercise, restIllustration, action, abandon, error, transitioning = false,
}) {
  const [command, setCommand] = useState(null);
  const [busy, setBusy] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const config = run.session.exercises[run.index];
  const resting = run.phase === "rest";
  const illustration = resting ? restIllustration : exercise;
  const preparing = run.phase === "preparing";
  const timed = resting || config.workSeconds != null;
  const paused = run.pausedAt !== null;
  const remaining = remainingSeconds(run, now);
  const done = run.phase === "exercise-done";
  const totalSets = run.session.exercises.reduce((sum, item) => sum + (item.sets ?? 1), 0);
  const progress = getWorkoutProgress(run, now);
  const restTarget = resting ? nextWorkoutTarget(run) : null;
  const finalRest = resting && !restTarget;
  const next = restTarget ? run.session.exercises[restTarget.index] : null;
  const fullDuration = preparing ? 5 : resting ? config.restSeconds : config.workSeconds;
  const fraction = timed && fullDuration ? Math.max(0, 1 - remaining / fullDuration) : 0;
  const confirmation = command ? workoutCommands[command] : null;

  function chooseCommand(nextCommand) {
    action("pause");
    setCommand(nextCommand);
  }

  function cancelCommand() {
    setCommand(null);
  }

  function changeInstructions(open) {
    if (open && !paused) action("pause");
    setInstructionsOpen(open);
  }

  return (
    <section className="workout-active" aria-label="Active workout">
      {preparing && !paused && <div className="workout-active__countdown">
        <span key={remaining} className="workout-active__countdown-number"
          role="timer" aria-label="Starting in">{remaining}</span>
      </div>}
      <header className="workout-active__header page-heading">
        <h1>Workout in progress</h1>
        <DropdownMenu onOpenChange={(open) => { if (open && !paused) action("pause"); }}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="workout-active__menu-trigger"
              aria-label="Workout options" disabled={busy || transitioning}>
              <EllipsisVertical aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" variant="polygon" sideOffset={12} collisionPadding={16}>
            <DropdownMenuItem onSelect={() => chooseCommand("restart-workout")}>
              <RotateCcw aria-hidden="true" />Restart Workout
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => chooseCommand("restart-set")}>
              <RotateCcw aria-hidden="true" />Restart Set
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => chooseCommand("end")}>
              <Hexagon aria-hidden="true" fill="currentColor" />End Workout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <div className="workout-active__progress">
        <div className="flex justify-between gap-3">
          <span className="workout-active__progress-label">
            <span>Exercise {run.index + 1} of {run.session.exercises.length}</span>
            <span className="workout-active__progress-separator" aria-hidden="true">-</span>
            <strong>
              Set {restTarget?.index === run.index ? restTarget.set : run.set} of {config.sets ?? 1}
            </strong>
          </span>
          <span>{progress.percentage}%</span>
        </div>
        <div className="workout-active__progress-track">
          <progress className="sr-only" aria-label="Workout progress"
            value={progress.percentage} max={100}
            aria-valuetext={`${progress.percentage}% complete. ${resting ? "Rest" : "Work"} interval. `
              + `${run.stats.sets} of ${totalSets} sets completed.`} />
          {progress.segments.map((segment) => (
            <span key={segment.id} className="workout-active__progress-segment" aria-hidden="true"
              style={{
                width: `${segment.width}%`,
                "--progress-set-width": `${100 / segment.sets}%`,
                "--progress-work-width": `${segment.workShare * 100 / segment.sets}%`,
                "--progress-unfilled": `${(1 - segment.fill) * 100}%`,
              }}>
              {segment.id === config.id && (
                <span className="workout-active__progress-current"
                  style={{ animationPlayState: paused ? "paused" : "running" }} />
              )}
              <span className="workout-active__progress-fill" />
            </span>
          ))}
          {progress.boundaries.map((boundary) => (
            <span key={boundary.id} className="workout-active__progress-divider" aria-hidden="true"
              style={{ left: `${boundary.position}%` }} />
          ))}
        </div>
      </div>
      <div className="workout-active__exercise-heading">
        <h2>{resting ? "Rest" : config.name}</h2>
        {resting && next && <p className="workout-active__next">
          <Timer aria-hidden="true" />
          <span>Next: {next.name} · Set {restTarget.set} of {next.sets ?? 1}</span>
        </p>}
        {!resting && !done && config.restSeconds > 0 && <p className="workout-active__next">
          <Timer aria-hidden="true" />
          <span>Next: {run.set === (config.sets ?? 1) && run.index === run.session.exercises.length - 1
            ? `Final rest · ${formatDuration(config.restSeconds)}`
            : `Rest · ${formatDuration(config.restSeconds)}`}</span>
        </p>}
      </div>
      <div className="workout-active__media">
        <div className="workout-active__media-content">
          {illustration ? <ExerciseIllustration key={resting ? "rest" : config.id}
            exercise={illustration} animate={!resting} playing={!preparing && !paused && !done}
            className="workout-active__illustration" />
            : <p className="text-muted-foreground">Illustration unavailable.</p>}
          {paused && <div className="workout-active__pause-overlay" role="status">
            <div className="workout-active__pause-stamp">
              <Pause aria-hidden="true" fill="currentColor" strokeWidth={3} />
              <span>PAUSE</span>
            </div>
            <p className="workout-active__pause-note">Click resume to continue below</p>
          </div>}
        </div>
        <div className="workout-active__metrics" data-combined={timed && config.reps != null && !resting}>
          {timed ? <div className="workout-active__clock"
            style={{ "--timer-progress": `${fraction * 360}deg` }}>
            <div>
              <span className={`workout-active__time${remaining >= 3600
                ? " workout-active__time--long" : ""}`} role="timer"
                aria-label={resting ? "Rest remaining" : "Work remaining"}>
                {formatDuration(remaining)}
              </span>
              <span>{paused ? "Paused" : preparing ? "Get ready" :
                done ? "Set complete" : finalRest && remaining === 0 ? "Rest complete"
                  : resting ? "Resting" : "Working"}</span>
            </div>
          </div> : config.reps == null && <div className="workout-active__target">
            Follow the instructions, then mark completed.
          </div>}
          {config.reps != null && !resting && <div className="workout-active__reps">
            <span className="workout-active__reps-value">{config.reps}</span>{" "}
            <span className="workout-active__reps-label">Reps</span>
          </div>}
        </div>
        {!resting && exercise && <Button variant="ghost" size="icon"
          className="workout-active__info" aria-label="Instructions and proper form"
          disabled={transitioning}
          title="Instructions and proper form" onClick={() => changeInstructions(true)}>
          <Info aria-hidden="true" />
        </Button>}
      </div>
      <div className="workout-active__actions">
        <Button variant="secondary" disabled={transitioning}
          onClick={() => action(paused ? "resume" : "pause")}>
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {paused ? "Resume" : "Pause"}
        </Button>
        {done || run.phase === "work" ? <Button variant="primary-solid"
          disabled={paused || transitioning}
          onClick={() => action("complete")}>
          {timed ? "Complete" : !done && run.set < (config.sets ?? 1) ? "Next Set" :
            config.reps == null && config.sets == null && config.workSeconds == null ? "Completed" : "Complete"}
        </Button> : null}
        {resting && <Button variant="primary-solid" disabled={paused || transitioning}
          onClick={() => action("continue")}>{finalRest ? "Complete" : "Continue"}</Button>}
      </div>
      {error && <p role="alert" className="workout-active__error text-destructive">{error}</p>}
      <Dialog open={instructionsOpen} onOpenChange={changeInstructions}>
        <DialogContent>
          <DialogTitle>{config.name}</DialogTitle>
          <DialogDescription>Instructions &amp; proper form</DialogDescription>
          <div className="workout-active__form-guide">
            <ol>{exercise?.instructions?.map((instruction) => <li key={instruction}>{instruction}</li>)}</ol>
            <ul>{exercise?.formTips?.map((tip) => <li key={tip}>{tip}</li>)}</ul>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmDialog open={Boolean(command)}
        onOpenChange={(open) => { if (!open) cancelCommand(); }}
        title={confirmation?.title} confirmLabel={confirmation?.label} busy={busy}
        busyLabel="Working…" error={command === "end" ? error : null}
        onConfirm={async () => {
          setBusy(true);
          try {
            if (command === "end") {
              if (!await abandon()) return;
            } else {
              action(command);
              action("pause");
            }
            setCommand(null);
          } finally { setBusy(false); }
        }}>
        {confirmation?.message}
      </ConfirmDialog>
    </section>
  );
}
