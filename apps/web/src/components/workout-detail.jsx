import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, Plus, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ExerciseIllustration } from "@/components/exercise-illustration";
import { ExercisePlanPicker } from "@/components/form/exercise-plan-picker";
import { useExerciseLibrary } from "@/hooks/use-exercise-library";

export function WorkoutDetail({ profile, exerciseId }) {
  const { exercises, loading, error, reload, toggleFavorite, pending } = useExerciseLibrary(profile);
  const [addingToPlan, setAddingToPlan] = useState(false);
  const exercise = exercises.find((item) => item.id === exerciseId);
  return (
    <section className="workouts-library exercise-detail" aria-label="Exercise details">
      <Link className="exercise-detail__back" to="/page/workouts" state={{ profile }}>
        <ChevronLeft aria-hidden="true" />Back to Exercises
      </Link>
      {loading && <p role="status">Loading exercise…</p>}
      {error && <div className="workouts-library__empty" role="alert">
        <p>{error}</p><Button variant="secondary" onClick={reload}>Retry</Button>
      </div>}
      {!loading && !error && !exercise && <div className="workouts-library__empty">
        <h1>Exercise not found</h1><p>Return to Exercises to choose another exercise.</p>
      </div>}
      {!loading && !error && exercise && <>
        <header className="workouts-library__header page-heading">
          <h1>{exercise.name}</h1><p>{exercise.equipment} · {exercise.difficulty}</p>
        </header>
        <div className="exercise-detail__layout">
          <ExerciseIllustration key={exercise.images[0]} exercise={exercise} animate />
          <div className="exercise-detail__information">
            <section><h2 className="form-section__title">Muscles targeted</h2>
              <dl className="exercise-detail__muscles">
                <dt>Primary</dt><dd>{exercise.primaryMuscles.join(", ")}</dd>
                <dt>Secondary</dt><dd>{exercise.secondaryMuscles.join(", ")}</dd>
              </dl>
            </section>
            <section><h2 className="form-section__title">How to do it</h2>
              <ol className="exercise-detail__steps">
                {exercise.instructions.map((step) => <li key={step}>{step}</li>)}
              </ol>
            </section>
            <section><h2 className="form-section__title">Proper form</h2>
              <ul className="exercise-detail__tips">
                {exercise.formTips.map((tip) => <li key={tip}>{tip}</li>)}
              </ul>
            </section>
          </div>
        </div>
        <div className="exercise-detail__actions">
          <Button variant="secondary" aria-pressed={exercise.favorite}
            disabled={pending.includes(exercise.id)} onClick={() => toggleFavorite(exercise)}>
            <Star aria-hidden="true" fill={exercise.favorite ? "currentColor" : "none"} />
            {exercise.favorite ? "Favorited" : "Favorite"}
          </Button>
          <Button variant="primary-solid" onClick={() => setAddingToPlan(true)}>
            <Plus aria-hidden="true" />Add to workout
          </Button>
        </div>
        {addingToPlan && <ExercisePlanPicker exercise={exercise} profile={profile}
          onClose={() => setAddingToPlan(false)} />}
      </>}
    </section>
  );
}
