import React, { useEffect, useRef } from "react";
import { CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";

export const workoutIcons = [
  { id: "calendar", label: "General" },
  { id: "baseball", label: "Baseball" },
  { id: "basketball", label: "Basketball" },
  { id: "soccer", label: "Soccer" },
  { id: "softball", label: "Softball" },
  { id: "dumbbells", label: "Weights" },
  { id: "running", label: "Running" },
  { id: "cycling", label: "Cycling" },
  { id: "fitness", label: "Fitness" },
  { id: "volleyball", label: "Volleyball" },
  { id: "football", label: "Football" },
  { id: "kettlebell", label: "Kettlebell" },
  { id: "jump-rope", label: "Jump rope" },
];

export function WorkoutIcon({ icon = "calendar", sheet, className }) {
  const index = Math.max(0, workoutIcons.findIndex((option) => option.id === icon));
  if (!sheet?.src) return <CalendarDays aria-hidden="true" className={className} />;
  const column = index % sheet.columns;
  const row = Math.floor(index / sheet.columns);
  return (
    <span aria-hidden="true" className={cn("workout-icon", className)} style={{
      backgroundImage: `url(${JSON.stringify(sheet.src)})`,
      backgroundSize: `${sheet.columns * 100}% ${sheet.rows * 100}%`,
      backgroundPosition: `${column * 100 / (sheet.columns - 1)}% ${row * 100 / (sheet.rows - 1)}%`,
    }} />
  );
}

export function WorkoutIconTrigger({ workout, onChoose }) {
  const press = useRef(null);
  function cancelPress() {
    clearTimeout(press.current?.timer);
    press.current = null;
  }
  useEffect(() => () => clearTimeout(press.current?.timer), []);
  return (
    <button type="button" className="workout-plan__icon-button"
      aria-label={`Change icon for ${workout.name}`}
      title="Hold for one second to change icon"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        cancelPress();
        const pointer = { x: event.clientX, y: event.clientY };
        pointer.timer = setTimeout(() => {
          press.current = null;
          onChoose(workout);
        }, 1000);
        press.current = pointer;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const pointer = press.current;
        if (pointer && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) {
          cancelPress();
        }
      }}
      onPointerUp={cancelPress} onPointerCancel={cancelPress} onLostPointerCapture={cancelPress}
      onBlur={cancelPress} onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => { if (event.detail === 0) onChoose(workout); }}>
      <WorkoutIcon icon={workout.icon} sheet={workout.iconSheet} className="workout-plan__icon" />
    </button>
  );
}
