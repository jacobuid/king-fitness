import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WorkoutIcon, workoutIcons } from "@/components/workout-icon";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";

export function WorkoutIconPicker({ workout, profileId, onClose, onSaved }) {
  const api = useApi();
  const { notify } = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function selectIcon(icon) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await api(`/api/plans/${encodeURIComponent(workout.id)}/icon`, {
        method: "PUT", json: { profileId, icon },
      });
      onSaved(icon);
      notify({ variant: "success", title: "Workout icon", message: "Icon updated." });
    } catch (failure) {
      setError(failure.message);
    } finally { setSaving(false); }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent onEscapeKeyDown={(event) => { if (saving) event.preventDefault(); }}>
        <DialogTitle>Workout icon</DialogTitle>
        <DialogDescription>Choose an icon for {workout.name}.</DialogDescription>
        <div className="workout-icon-picker" aria-busy={saving}>
          {workoutIcons.map(({ id, label }) => (
            <Button key={id} variant={(workout.icon || "calendar") === id
              ? "primary-solid" : "secondary"}
              className="workout-icon-picker__option" disabled={saving}
              aria-pressed={(workout.icon || "calendar") === id}
              onClick={() => selectIcon(id)}>
              <WorkoutIcon icon={id} sheet={workout.iconSheet} /><span>{label}</span>
            </Button>
          ))}
        </div>
        {saving && <p role="status">Saving icon…</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}
