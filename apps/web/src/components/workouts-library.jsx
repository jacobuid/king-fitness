import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExerciseFilters } from "@/components/form/exercise-filters";
import { ExercisePlanPicker } from "@/components/form/exercise-plan-picker";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { useExerciseLibrary } from "@/hooks/use-exercise-library";

const emptyFilters = { query: "", muscle: [], equipment: [], difficulty: [], favorites: false };

export function WorkoutsLibrary({ profile }) {
  const { exercises, loading, error, reload, toggleFavorite, pending } = useExerciseLibrary(profile);
  const [filters, setFilters] = useState(emptyFilters);
  const [planExercise, setPlanExercise] = useState(null);
  const filtered = exercises.filter((exercise) => {
    const search = [exercise.name, exercise.muscleGroup,
      ...exercise.primaryMuscles, ...exercise.secondaryMuscles].join(" ").toLowerCase();
    return search.includes(filters.query.trim().toLowerCase()) &&
      (!filters.muscle.length || filters.muscle.includes(exercise.muscleGroup)) &&
      (!filters.equipment.length || filters.equipment.includes(exercise.equipment)) &&
      (!filters.difficulty.length || filters.difficulty.includes(exercise.difficulty)) &&
      (!filters.favorites || exercise.favorite);
  });
  return (
    <section className="workouts-library workouts-library--exercises"
      aria-labelledby="workouts-heading">
      <header className="workouts-library__header page-heading">
        <h1 id="workouts-heading">Exercises</h1>
      </header>
      <ExerciseFilters value={filters} onChange={setFilters} />
      {!loading && !error && <p className="workouts-library__count" role="status">
        {filtered.length} {filtered.length === 1 ? "exercise" : "exercises"}
      </p>}
      <div className="workouts-library__results" role="region" aria-label="Exercise tiles"
        tabIndex={0}>
      {loading && <p role="status">Loading exercises…</p>}
      {error && <div className="workouts-library__empty" role="alert">
        <p>{error}</p><Button variant="secondary" onClick={reload}>Retry</Button>
      </div>}
      {!loading && !error && <>
        {filtered.length === 0 && <div className="workouts-library__empty">
          <h2>No exercises found</h2><p>Try another search or clear your filters.</p>
          <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>Clear filters</Button>
        </div>}
        <div className="workouts-library__grid workouts-library__grid--exercises">
          {filtered.map((exercise) => (
            <article className="exercise-card" key={exercise.id}>
              <Button variant="ghost" size="icon" className="exercise-card__favorite"
                aria-label={`Favorite ${exercise.name}`} aria-pressed={exercise.favorite}
                disabled={pending.includes(exercise.id)} onClick={() => toggleFavorite(exercise)}>
                <Star aria-hidden="true" fill={exercise.favorite ? "currentColor" : "none"} />
              </Button>
              <Link className="exercise-card__view" to={`/page/workouts/${exercise.id}`}
                state={{ profile }} aria-label={`View ${exercise.name}`}>
                <ExerciseIllustration key={exercise.images[0]} exercise={exercise} />
                <div className="exercise-card__info">
                  <h2>{exercise.name}</h2>
                  <p>{exercise.muscleGroup} · {exercise.equipment}</p>
                  <span className="exercise-card__level">{exercise.difficulty}</span>
                </div>
              </Link>
              <Button variant="secondary" size="sm" className="exercise-card__add"
                onClick={() => setPlanExercise(exercise)}>
                <Plus aria-hidden="true" />Add to workout
              </Button>
            </article>
          ))}
        </div>
      </>}
      </div>
      {planExercise && <ExercisePlanPicker exercise={planExercise} profile={profile}
        onClose={() => setPlanExercise(null)} />}
    </section>
  );
}
