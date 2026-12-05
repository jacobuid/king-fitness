import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";

export function PlansLibrary({ profile }) {
  const api = useApi();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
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
    <header className="workouts-library__header"><h1 id="plans-heading">Plans</h1>
      <p>Your exercises. Your plan.</p></header>
    {loading && <p role="status">Loading plans…</p>}
    {error && <div role="alert"><p>{error}</p>
      <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
    </div>}
    {!loading && !error && <>
      {plans.length === 0 && <p className="workouts-library__empty">
        Add an exercise from Workouts to create your first plan.
      </p>}
      <div className="workouts-library__grid">
        {plans.map((plan) => <article className="workout-plan" key={plan.id}>
          <CalendarDays aria-hidden="true" /><h2>{plan.name}</h2>
          <ul>{plan.exercises.map((exercise) => <li key={exercise.id}>{exercise.name}</li>)}</ul>
        </article>)}
      </div>
      <Button asChild variant="secondary"><Link to="/page/home?view=workouts" state={{ profile }}>
        Browse exercises
      </Link></Button>
    </>}
  </section>;
}
