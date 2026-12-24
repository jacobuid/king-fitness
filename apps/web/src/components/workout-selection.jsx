import React, { useState } from "react";
import { Play, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkoutIcon } from "@/components/workout-icon";

export function WorkoutSelection({ workouts, loading, error, reload, onSelect }) {
  const [query, setQuery] = useState("");
  const filtered = workouts.filter((workout) =>
    workout.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section className="workout-flow__selection" aria-label="Choose workout">
      <Input icon={Search} aria-label="Search workouts" placeholder="Search workouts…"
        value={query} onChange={(event) => setQuery(event.target.value)} />
      {loading && <p role="status">Loading workouts…</p>}
      {error && <div role="alert"><p>{error}</p>
        <Button variant="secondary" onClick={reload}>Retry</Button>
      </div>}
      {!loading && !error && <div className="workout-flow__choices" aria-label="Your workouts">
        {!filtered.length && <p className="text-muted-foreground">
          {workouts.length ? "No workouts match your search." : "Create a workout from the Workouts tab first."}
        </p>}
        {filtered.map((workout) => (
          <article key={workout.id} className="workout-plan workout-plan--selectable"
            onClick={(event) => {
              if (!event.target.closest("button")) onSelect(workout);
            }}>
            <WorkoutIcon icon={workout.icon} sheet={workout.iconSheet}
              className="workout-plan__icon" />
            <div className="workout-plan__info">
              <h2><button type="button" className="workout-plan__name"
                aria-label={`Select ${workout.name}`} onClick={() => onSelect(workout)}>
                {workout.name}
              </button></h2>
              <p className="text-sm text-muted-foreground">
                {workout.exercises.length} {workout.exercises.length === 1 ? "exercise" : "exercises"}
              </p>
            </div>
            <Button variant="primary-solid" size="icon" className="size-12 shrink-0"
              aria-label={`Start ${workout.name}`} title={`Start ${workout.name}`}
              disabled={!workout.exercises.length} onClick={() => onSelect(workout)}>
              <Play aria-hidden="true" fill="currentColor" />
            </Button>
          </article>
        ))}
      </div>}
    </section>
  );
}
