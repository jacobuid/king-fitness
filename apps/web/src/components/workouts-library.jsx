import React, { useState } from "react";
import { Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ExerciseFilters } from "@/components/form/exercise-filters";
import { ExercisePlanPicker } from "@/components/form/exercise-plan-picker";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { useExerciseLibrary } from "@/hooks/use-exercise-library";

const emptyFilters = { query: "", muscle: "", equipment: "", difficulty: "", favorites: false };

export function WorkoutsLibrary({ profile }) {
  const { exercises, loading, error, reload, toggleFavorite, pending } = useExerciseLibrary(profile);
  const [filters, setFilters] = useState(emptyFilters);
  const [detailId, setDetailId] = useState(null);
  const [planExercise, setPlanExercise] = useState(null);
  const detail = exercises.find((exercise) => exercise.id === detailId);
  const filtered = exercises.filter((exercise) => {
    const search = [exercise.name, exercise.muscleGroup,
      ...exercise.primaryMuscles, ...exercise.secondaryMuscles].join(" ").toLowerCase();
    return search.includes(filters.query.trim().toLowerCase()) &&
      (!filters.muscle || exercise.muscleGroup === filters.muscle) &&
      (!filters.equipment || exercise.equipment === filters.equipment) &&
      (!filters.difficulty || exercise.difficulty === filters.difficulty) &&
      (!filters.favorites || exercise.favorite);
  });
  return (
    <section className="workouts-library" aria-labelledby="workouts-heading">
      <header className="workouts-library__header">
        <h1 id="workouts-heading">Workouts</h1>
        <p>Find your next movement.</p>
      </header>
      <ExerciseFilters value={filters} onChange={setFilters} />
      {loading && <p role="status">Loading exercises…</p>}
      {error && <div className="workouts-library__empty" role="alert">
        <p>{error}</p><Button variant="secondary" onClick={reload}>Retry</Button>
      </div>}
      {!loading && !error && <>
        <p className="workouts-library__count" role="status">
          {filtered.length} {filtered.length === 1 ? "exercise" : "exercises"}
        </p>
        {filtered.length === 0 && <div className="workouts-library__empty">
          <h2>No exercises found</h2><p>Try another search or clear your filters.</p>
          <Button variant="secondary" onClick={() => setFilters(emptyFilters)}>Clear filters</Button>
        </div>}
        <div className="workouts-library__grid">
          {filtered.map((exercise) => (
            <article className="exercise-card" key={exercise.id}>
              <Button variant="ghost" size="icon" className="exercise-card__favorite"
                aria-label={`Favorite ${exercise.name}`} aria-pressed={exercise.favorite}
                disabled={pending.includes(exercise.id)} onClick={() => toggleFavorite(exercise)}>
                <Star aria-hidden="true" fill={exercise.favorite ? "currentColor" : "none"} />
              </Button>
              <button type="button" className="exercise-card__view"
                aria-label={`View ${exercise.name}`} onClick={() => setDetailId(exercise.id)}>
                <ExerciseIllustration key={exercise.images[0]} exercise={exercise} />
                <div className="exercise-card__info">
                  <h2>{exercise.name}</h2>
                  <p>{exercise.muscleGroup} · {exercise.equipment}</p>
                  <span className="exercise-card__level">{exercise.difficulty}</span>
                </div>
              </button>
              <Button variant="secondary" size="sm" className="exercise-card__add"
                onClick={() => setPlanExercise(exercise)}>
                <Plus aria-hidden="true" />Add to plan
              </Button>
            </article>
          ))}
        </div>
      </>}
      {detail && <Dialog open onOpenChange={(open) => { if (!open) setDetailId(null); }}>
        <DialogContent fullscreen className="exercise-detail" header={<>
          <DialogTitle>{detail.name}</DialogTitle>
          <DialogDescription>{detail.equipment} · {detail.difficulty}</DialogDescription>
        </>} footer={<div className="exercise-detail__actions">
          <Button variant="secondary" aria-pressed={detail.favorite}
            disabled={pending.includes(detail.id)} onClick={() => toggleFavorite(detail)}>
            <Star aria-hidden="true" fill={detail.favorite ? "currentColor" : "none"} />
            {detail.favorite ? "Favorited" : "Favorite"}
          </Button>
          <Button variant="primary-solid" onClick={() => setPlanExercise(detail)}>
            <Plus aria-hidden="true" />Add to plan
          </Button>
        </div>}>
          <div className="exercise-detail__layout">
            <ExerciseIllustration exercise={detail} />
            <div className="exercise-detail__information">
              <section><h3 className="form-section__title">Muscles targeted</h3>
                <dl className="exercise-detail__muscles">
                  <dt>Primary</dt><dd>{detail.primaryMuscles.join(", ")}</dd>
                  <dt>Secondary</dt><dd>{detail.secondaryMuscles.join(", ")}</dd>
                </dl>
              </section>
              <section><h3 className="form-section__title">How to do it</h3>
                <ol className="exercise-detail__steps">
                  {detail.instructions.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </section>
              <section><h3 className="form-section__title">Proper form</h3>
                <ul className="exercise-detail__tips">
                  {detail.formTips.map((tip) => <li key={tip}>{tip}</li>)}
                </ul>
              </section>
            </div>
          </div>
        </DialogContent>
      </Dialog>}
      {planExercise && <ExercisePlanPicker exercise={planExercise} profile={profile}
        onClose={() => setPlanExercise(null)} />}
    </section>
  );
}
