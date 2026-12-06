import React, { useState } from "react";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorkoutExerciseFields } from "@/components/form/workout-exercise-fields";
import { useApi } from "@/hooks/use-api";
import { useExerciseLibrary } from "@/hooks/use-exercise-library";
import { useFormValidation } from "@/hooks/use-form-validation";
import { useToast } from "@/components/ui/toast";

const timerSeconds = (value) => value === null
  ? null : Number(value);

function draftExercise(exercise) {
  return {
    id: exercise.id, name: exercise.name,
    sets: exercise.sets == null ? null : String(exercise.sets),
    reps: exercise.reps == null ? null : String(exercise.reps),
    workSeconds: exercise.workSeconds == null ? null : String(exercise.workSeconds),
    restSeconds: exercise.restSeconds > 0 ? String(exercise.restSeconds) : null,
  };
}

export function WorkoutEditor({ profile, workout, onClose, onSaved }) {
  const api = useApi();
  const validate = useFormValidation();
  const { notify } = useToast();
  const { exercises, loading, error, reload } = useExerciseLibrary(profile);
  const [name, setName] = useState(workout?.name ?? "");
  const [description, setDescription] = useState(workout?.description ?? "");
  const [items, setItems] = useState(() => (workout?.exercises ?? []).map(draftExercise));
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [activeDeleteId, setActiveDeleteId] = useState(null);
  const available = exercises.filter((exercise) =>
    !items.some((item) => item.id === exercise.id) &&
    exercise.name.toLowerCase().includes(search.trim().toLowerCase()));

  function move(index, direction) {
    setItems((current) => {
      if (index + direction < 0 || index + direction >= current.length) return current;
      const next = [...current];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  function reorder(id, targetId) {
    setItems((current) => {
      const from = current.findIndex((item) => item.id === id);
      const to = current.findIndex((item) => item.id === targetId);
      if (from < 0 || to < 0 || from === to) return current;
      const next = [...current];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  }

  async function save(event) {
    event.preventDefault();
    if (busy || !validate(event.currentTarget)) return;
    if (!name.trim()) {
      notify({ title: "Workout name", message: "Enter a workout name." });
      return;
    }
    for (const item of items) {
      for (const [field, label] of [["workSeconds", "Work timer"], ["restSeconds", "Rest timer"]]) {
        if (item[field] !== null && timerSeconds(item[field]) === 0) {
          notify({ title: label, message: `${item.name}: enter at least 1 second or switch the timer off.` });
          return;
        }
      }
    }
    setBusy(true);
    try {
      const number = (value) => value === null ? null : Number(value);
      await api(workout ? `/api/plans/${encodeURIComponent(workout.id)}` : "/api/plans", {
        method: workout ? "PUT" : "POST",
        json: {
          profileId: profile.id, name: name.trim(), description: description.trim(),
          exercises: items.map((item) => ({
            id: item.id, sets: number(item.sets), reps: number(item.reps),
            workSeconds: timerSeconds(item.workSeconds), restSeconds: timerSeconds(item.restSeconds) ?? 0,
          })),
        },
      });
      onSaved();
    } catch (failure) {
      notify({ title: "Workout", message: failure.message });
    } finally { setBusy(false); }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent fullscreen onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (busy) event.preventDefault(); }}
        header={<>
          <DialogTitle>{workout ? "Edit workout" : "Create workout"}</DialogTitle>
          <DialogDescription>Choose exercises and configure your routine.</DialogDescription>
        </>}
        footer={<div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button form="workout-editor" type="submit" variant="primary-solid" disabled={busy}>
            {busy ? "Saving…" : "Save workout"}
          </Button>
        </div>}>
        <form id="workout-editor" noValidate onSubmit={save}>
          <fieldset disabled={busy} className="grid min-w-0 gap-6">
            <div className="grid gap-3">
              <Label htmlFor="workout-name">Workout name</Label>
              <Input id="workout-name" required maxLength={60} placeholder="Workout name"
                value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="grid gap-3">
              <Label htmlFor="workout-description">Description (optional)</Label>
              <Input id="workout-description" maxLength={1000} placeholder="About this workout"
                value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
            <section className="grid gap-4" aria-label="Workout exercises">
              <h2 className="text-2xl">Your exercises</h2>
              {!items.length && <p className="text-muted-foreground">
                Save now and add exercises later. Add at least one before starting this workout.
              </p>}
              {items.map((item, index) => <WorkoutExerciseFields key={item.id}
                item={item} index={index} disabled={busy}
                activeDeleteId={activeDeleteId} onActivateDelete={setActiveDeleteId}
                onChange={(updated) => setItems((current) => current.map((entry) =>
                  entry.id === item.id ? updated : entry))}
                onRemove={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
                onMove={(direction) => move(index, direction)}
                onReorder={(targetId) => reorder(item.id, targetId)} />)}
            </section>
            <section className="grid gap-3" aria-label="Add exercises">
              <h2 className="text-2xl">Add exercises</h2>
              <Input icon={Search} aria-label="Search exercises to add" placeholder="Search exercises"
                value={search} onChange={(event) => setSearch(event.target.value)} />
              {loading && <p role="status">Loading exercises…</p>}
              {error && <div role="alert"><p>{error}</p>
                <Button type="button" variant="secondary" onClick={reload}>Retry</Button>
              </div>}
              {!loading && !error && !available.length && <p className="text-muted-foreground">
                No more matching exercises.
              </p>}
              {available.map((exercise) => <Button key={exercise.id} type="button"
                variant="secondary" className="justify-start" disabled={items.length >= 100}
                onClick={() => setItems((current) => [...current, draftExercise(exercise)])}>
                <Plus aria-hidden="true" />{exercise.name}
              </Button>)}
            </section>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
