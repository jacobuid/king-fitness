import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { Button } from "@/components/ui/button";
import { WorkoutEditor } from "@/components/form/workout-editor";
import { SwipeDeleteRow } from "@/components/ui/swipe-delete-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { WorkoutIconTrigger } from "@/components/workout-icon";
import { WorkoutIconPicker } from "@/components/workout-icon-picker";

export function PlansLibrary({ profile }) {
  const api = useApi();
  const { notify } = useToast();
  const createButton = useRef(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(null);
  const [activeDeleteId, setActiveDeleteId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [iconTarget, setIconTarget] = useState(null);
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

  async function deleteWorkout() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/api/plans/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE", json: { profileId: profile.id },
      });
      setPlans((current) => current.filter((workout) => workout.id !== deleteTarget.id));
      setDeleteTarget(null);
      setActiveDeleteId(null);
      notify({ variant: "success", title: "Workout deleted", message: `${deleteTarget.name} deleted.` });
      requestAnimationFrame(() => createButton.current?.focus());
    } catch (failure) { setDeleteError(failure.message); }
    finally { setDeleting(false); }
  }
  return <section className="workouts-library workout-list" aria-labelledby="plans-heading">
    <header className="workouts-library__header page-heading"><h1 id="plans-heading">Workouts</h1>
      <p>Your exercises. Your workout.</p></header>
    {loading && <p role="status">Loading workouts…</p>}
    {error && <div role="alert"><p>{error}</p>
      <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
    </div>}
    {!loading && !error && <>
      {plans.length === 0 && <p className="workouts-library__empty">
        Create your first workout and choose the exercises you want to include.
      </p>}
      <div className="workouts-library__grid workouts-library__grid--workouts">
        {plans.map((plan) => <SwipeDeleteRow key={plan.id} id={plan.id} name={plan.name}
          itemType="workout" deleteVerb="Delete" activeId={activeDeleteId}
          onActivate={setActiveDeleteId} disabled={deleting} onDelete={() => {
            setDeleteError("");
            setDeleteTarget(plan);
          }}>
        <article className="workout-plan">
          <WorkoutIconTrigger workout={plan} onChoose={setIconTarget} />
          <div className="workout-plan__info">
            <h2>{plan.name}</h2>
            <p className="text-sm text-muted-foreground">
              {plan.exercises.length} {plan.exercises.length === 1 ? "exercise" : "exercises"}
            </p>
          </div>
          <Button variant="secondary" size="icon" className="size-12 shrink-0"
            aria-label={`Edit ${plan.name}`} onClick={() => setEditor({ workout: plan })}>
            <Pencil aria-hidden="true" />
          </Button>
        </article>
        </SwipeDeleteRow>)}
      </div>
    </>}
    <div className="workout-list__actions">
      <Button ref={createButton} variant="primary-solid" onClick={() => setEditor({ workout: null })}>
        <Plus aria-hidden="true" />Create workout
      </Button>
      <Button asChild variant="secondary"><Link to="/page/workouts" state={{ profile }}>
        Browse exercises
      </Link></Button>
    </div>
    {editor && <WorkoutEditor profile={profile} workout={editor.workout}
      onClose={() => setEditor(null)} onSaved={() => {
        setEditor(null);
        setRevision((value) => value + 1);
      }} />}
    {iconTarget && <WorkoutIconPicker workout={iconTarget} profileId={profile.id}
      onClose={() => setIconTarget(null)} onSaved={(icon) => {
        setPlans((current) => current.map((plan) => plan.id === iconTarget.id
          ? { ...plan, icon } : plan));
        setIconTarget(null);
      }} />}
    <ConfirmDialog open={Boolean(deleteTarget)} title="Delete workout?"
      confirmLabel="Delete workout" onConfirm={deleteWorkout} busy={deleting} error={deleteError}
      onOpenChange={(open) => {
        if (!open) { setDeleteTarget(null); setActiveDeleteId(null); setDeleteError(""); }
      }}>
      Delete {deleteTarget?.name}? Saved results will remain in Progress.
    </ConfirmDialog>
  </section>;
}
