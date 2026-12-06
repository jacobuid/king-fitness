import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useApi } from "@/hooks/use-api";
import { useFormValidation } from "@/hooks/use-form-validation";
import { useToast } from "@/components/ui/toast";
import { ListPlus } from "lucide-react";

export function ExercisePlanPicker({ exercise, profile, onClose }) {
  const api = useApi();
  const validate = useFormValidation();
  const { notify } = useToast();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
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

  async function save(plan) {
    setBusy(true);
    setError("");
    try {
      await api(plan ? `/api/plans/${encodeURIComponent(plan.id)}/exercises` : "/api/plans", {
        method: "POST", json: { profileId: profile.id, exerciseId: exercise.id, name: name.trim() },
      });
      notify({ variant: "success", title: "Added to workout",
        message: `${exercise.name} added to ${plan?.name || name.trim()}.` });
      onClose();
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent header={<>
        <DialogTitle>Add to a workout</DialogTitle>
        <DialogDescription>{exercise.name}</DialogDescription>
      </>}>
        <div className="grid gap-5">
          {loading && <p role="status">Loading workouts…</p>}
          {error && <div role="alert"><p>{error}</p>
            <Button variant="link" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
          </div>}
          {!loading && !error && <>
            <section className="grid gap-3">
              <h3 className="form-section__title">Existing workouts</h3>
              {plans.length === 0 && <p className="text-muted-foreground">No workouts yet. Create your first below.</p>}
              {plans.map((plan) => {
                const added = plan.exercises.some((item) => item.id === exercise.id);
                return <Button key={plan.id} variant="secondary" disabled={busy || added}
                  onClick={() => save(plan)}>
                  <ListPlus aria-hidden="true" />{plan.name}{added && " · Added"}
                </Button>;
              })}
            </section>
            <form noValidate className="grid gap-3" onSubmit={(event) => {
              event.preventDefault();
              if (!busy && validate(event.currentTarget)) save(null);
            }}>
              <h3 className="form-section__title">Create a workout</h3>
              <Label htmlFor="new-workout-plan" className="sr-only">Workout name</Label>
              <Input id="new-workout-plan" placeholder="Workout name" icon={ListPlus}
                required maxLength={60} value={name} disabled={busy}
                onChange={(event) => setName(event.target.value)} />
              <Button type="submit" variant="primary-solid" disabled={busy}>
                {busy ? "Saving…" : "Create workout & add"}
              </Button>
            </form>
          </>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
