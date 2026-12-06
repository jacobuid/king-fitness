import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { WorkoutTimerFields } from "@/components/form/workout-timer-fields";
import { SwipeDeleteRow } from "@/components/ui/swipe-delete-row";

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

export function WorkoutExerciseFields({
  item, index, onChange, onRemove, onMove, onReorder, activeDeleteId, onActivateDelete, disabled,
}) {
  const prefix = `workout-exercise-${item.id}`;
  const [expanded, setExpanded] = useState(true);
  return (
    <SwipeDeleteRow id={item.id} name={item.name} activeId={activeDeleteId}
      onActivate={onActivateDelete} onDelete={onRemove} onMove={onMove}
      onReorder={onReorder} disabled={disabled}>
    <section className="workout-editor__exercise" aria-label={item.name}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl">{index + 1}. {item.name}</h3>
        <div className="flex shrink-0">
          <Button type="button" variant="ghost" size="icon"
            aria-label={`${expanded ? "Collapse" : "Expand"} ${item.name}`}
            aria-expanded={expanded} aria-controls={`${prefix}-fields`}
            onClick={() => setExpanded((value) => !value)}>
            {expanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </Button>
        </div>
      </div>
      <div id={`${prefix}-fields`} hidden={!expanded}>
      <div className="grid grid-cols-2 gap-4">
        <OptionalNumber id={`${prefix}-sets`} label="Has sets" value={item.sets}
          initial={3} maximum={999} onChange={(sets) => onChange({ ...item, sets })} />
        <OptionalNumber id={`${prefix}-reps`} label="Has reps" value={item.reps}
          initial={10} maximum={9999} onChange={(reps) => onChange({ ...item, reps })} />
        <WorkoutTimerFields id={`${prefix}-work`} label="Work" value={item.workSeconds}
          onChange={(workSeconds) => onChange({ ...item, workSeconds })} />
        <WorkoutTimerFields id={`${prefix}-rest`} label="Rest" value={item.restSeconds}
          onChange={(restSeconds) => onChange({ ...item, restSeconds })} />
      </div>
      </div>
    </section>
    </SwipeDeleteRow>
  );
}
