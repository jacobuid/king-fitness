import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Pencil, Plus } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { WorkoutEditor } from "@/components/form/workout-editor";

function exerciseSummary(exercise) {
  const parts = [];
  if (exercise.sets != null) parts.push(`${exercise.sets} sets`);
  if (exercise.reps != null) parts.push(`${exercise.reps} reps`);
  if (exercise.workSeconds != null) parts.push(`${exercise.workSeconds}s work`);
  if (exercise.restSeconds > 0) parts.push(`${exercise.restSeconds}s rest`);
  return parts.join(" · ") || "No sets, reps, or timers configured";
}

export function PlansLibrary({ profile }) {
  const api = useApi();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(null);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api(`/api/plans?${new URLSearchParams({ profileId: profile.id })}`).then((rows) => {
      if (active) setPlans(rows);
    }).catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, profile.id, revision]);
  return <section className="workouts-library" aria-labelledby="plans-heading">
    <header className="workouts-library__header"><h1 id="plans-heading">Workouts</h1>
      <p>Your exercises. Your workout.</p></header>
    <Button variant="primary-solid" onClick={() => setEditor({ workout: null })}>
      <Plus aria-hidden="true" />Create workout
    </Button>
    {loading && <p role="status">Loading workouts…</p>}
    {error && <div role="alert"><p>{error}</p>
      <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
    </div>}
    {!loading && !error && <>
      {plans.length === 0 && <p className="workouts-library__empty">
        Create your first workout and choose the exercises you want to include.
      </p>}
      <div className="workouts-library__grid">
        {plans.map((plan) => <article className="workout-plan" key={plan.id}>
          <CalendarDays aria-hidden="true" /><h2>{plan.name}</h2>
          <ol className="grid gap-3">
            {plan.exercises.map((exercise, index) => <li key={exercise.id}>
              <span>{index + 1}. {exercise.name}</span>
              <span className="block text-sm text-muted-foreground">{exerciseSummary(exercise)}</span>
            </li>)}
          </ol>
          <Button variant="secondary" className="mt-4"
            aria-label={`Edit ${plan.name}`} onClick={() => setEditor({ workout: plan })}>
            <Pencil aria-hidden="true" />Edit workout
          </Button>
        </article>)}
      </div>
      <Button asChild variant="secondary"><Link to="/page/workouts" state={{ profile }}>
        Browse exercises
      </Link></Button>
    </>}
    {editor && <WorkoutEditor profile={profile} workout={editor.workout}
      onClose={() => setEditor(null)} onSaved={() => {
        setEditor(null);
        setRevision((value) => value + 1);
      }} />}
  </section>;
}
