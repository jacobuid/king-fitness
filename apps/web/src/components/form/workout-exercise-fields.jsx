import React from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

function OptionalNumber({ id, label, value, maximum, initial, onChange }) {
  const enabled = value !== null;
  return (
    <div className="grid content-start gap-3">
      <div className="flex items-center gap-2">
        <Switch id={`${id}-enabled`} checked={enabled}
          onCheckedChange={(checked) => onChange(checked ? String(initial) : null)} />
        <Label htmlFor={`${id}-enabled`}>{label}</Label>
      </div>
      <Input id={id} aria-label={label.replace("Has ", "Number of ")}
        type="number" inputMode="numeric" min={1} max={maximum} step={1}
        required={enabled} disabled={!enabled} value={value ?? ""}
        placeholder="Not used" onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function WorkoutExerciseFields({ item, index, count, onChange, onRemove, onMove }) {
  const prefix = `workout-exercise-${item.id}`;
  return (
    <section className="workout-editor__exercise" aria-label={item.name}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl">{index + 1}. {item.name}</h3>
        <div className="flex shrink-0">
          <Button type="button" variant="ghost" size="icon" disabled={index === 0}
            aria-label={`Move ${item.name} up`} onClick={() => onMove(-1)}>
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon" disabled={index === count - 1}
            aria-label={`Move ${item.name} down`} onClick={() => onMove(1)}>
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button type="button" variant="ghost" size="icon"
            aria-label={`Remove ${item.name}`} onClick={onRemove}>
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <OptionalNumber id={`${prefix}-sets`} label="Has sets" value={item.sets}
          initial={3} maximum={999} onChange={(sets) => onChange({ ...item, sets })} />
        <OptionalNumber id={`${prefix}-reps`} label="Has reps" value={item.reps}
          initial={10} maximum={9999} onChange={(reps) => onChange({ ...item, reps })} />
        <div className="grid content-start gap-3">
          <div className="flex items-center gap-2">
            <Switch id={`${prefix}-timer`} checked={item.workSeconds !== null}
              onCheckedChange={(checked) => onChange({
                ...item, workSeconds: checked ? "30" : null,
              })} />
            <Label htmlFor={`${prefix}-timer`}>Work timer</Label>
          </div>
          <Input aria-label="Work time (seconds)" type="number" inputMode="numeric"
            min={1} max={86400} step={1} required={item.workSeconds !== null}
            disabled={item.workSeconds === null} value={item.workSeconds ?? ""}
            placeholder="Seconds" onChange={(event) => onChange({
              ...item, workSeconds: event.target.value,
            })} />
          <span className="text-sm text-muted-foreground">Work time in seconds</span>
        </div>
        <div className="grid content-start gap-3">
          <Label htmlFor={`${prefix}-rest`} className="flex min-h-6 items-center">
            Rest time (seconds)
          </Label>
          <Input id={`${prefix}-rest`} type="number" inputMode="numeric" min={0}
            max={86400} step={1} required value={item.restSeconds}
            onChange={(event) => onChange({ ...item, restSeconds: event.target.value })} />
          <span className="text-sm text-muted-foreground">0 for no rest</span>
        </div>
      </div>
    </section>
  );
}
