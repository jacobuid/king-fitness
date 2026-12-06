import React from "react";
import { DurationPicker } from "@/components/form/duration-picker";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function WorkoutTimerFields({ id, label, value, onChange }) {
  const enabled = value !== null;
  return (
    <div className="grid content-start gap-3">
      <div className="flex items-center gap-2">
        <Switch id={`${id}-enabled`} checked={enabled}
          onCheckedChange={(checked) => onChange(checked ? "30" : null)} />
        <Label htmlFor={`${id}-enabled`}>{label} timer</Label>
      </div>
      <DurationPicker id={id} label={label} value={value} disabled={!enabled} onChange={onChange} />
    </div>
  );
}
