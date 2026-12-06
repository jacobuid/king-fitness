import React, { useState } from "react";
import { CalendarDays, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { estimateLabel } from "@/lib/workout-runner";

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
        {filtered.map((workout) => <Button key={workout.id} variant="ghost"
          className="workout-flow__choice" aria-label={`Select ${workout.name}`}
          onClick={() => onSelect(workout)}>
          <CalendarDays aria-hidden="true" />
          <span className="workout-flow__choice-text">
            <strong>{workout.name}</strong>
            <span>{workout.exercises.length} {workout.exercises.length === 1 ? "exercise" : "exercises"}
              {workout.exercises.length > 0 && ` · ${estimateLabel(workout.exercises)}`}
            </span>
            {!workout.exercises.length && <span>Add an exercise before starting</span>}
          </span>
        </Button>)}
      </div>}
    </section>
  );
}
