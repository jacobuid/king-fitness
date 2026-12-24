import React, { useEffect, useId, useRef } from "react";
import { CalendarDays } from "lucide-react";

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

const ballSeams = {
  baseball: "M7 2C19 9 19 23 7 30M25 2C13 9 13 23 25 30"
    + "M9 7l4-1M11 12l4-1M11 19l4 1M9 25l4 1M19 6l4 1M17 11l4 1M17 20l4-1M19 26l4-1",
  softball: "M2 10C12 9 22 16 23 29M3 7C15 6 26 17 26 27"
    + "M5 8l1 5M10 9l-1 5M15 12l-2 4M20 17l-4 2M23 23l-5 1",
  basketball: "M2 16h28M16 2v28M5 5C18 9 18 23 5 27M27 5C14 9 14 23 27 27",
  soccer: "m16 9 7 5-3 8h-8l-3-8 7-5ZM16 9V2M23 14l7-2M20 22l5 6M12 22l-5 6M9 14l-7-2",
  volleyball: "M16 16C9 10 5 11 2 13M16 16c-2 8 1 11 4 14M16 16c9-2 11-7 11-10"
    + "M6 5c9 0 14 5 15 9M3 20c4-7 9-8 12-6M10 29c-2-9 1-14 5-15",
};

export function WorkoutIcon({ icon = "calendar", ...props }) {
  const maskId = useId();
  let drawing;
  if (ballSeams[icon]) drawing = (
    <>
      <defs><mask id={maskId}>
        <circle cx="16" cy="16" r="14" fill="white" />
        <path d={ballSeams[icon]} fill={icon === "soccer" ? "black" : "none"}
          stroke="black" strokeWidth={icon === "baseball" || icon === "softball" ? 1.5 : 2} />
      </mask></defs>
      <circle cx="16" cy="16" r="14" mask={`url(#${maskId})`} />
    </>
  );
  if (icon === "dumbbells") drawing = (
    <>
      <rect x="9" y="13" width="14" height="6" rx="1" />
      <rect x="5" y="5" width="5" height="22" rx="2" />
      <rect x="22" y="5" width="5" height="22" rx="2" />
      <rect x="1" y="9" width="3" height="14" rx="1" />
      <rect x="28" y="9" width="3" height="14" rx="1" />
    </>
  );
  if (icon === "running") drawing = (
    <>
      <circle cx="22" cy="5" r="3.5" />
      <path d="m6 15 5-5 7 3 5 6h6M18 13l-5 9 7 3-1 5M13 22l-5 7H2"
        fill="none" stroke="currentColor" strokeWidth="4.5" />
    </>
  );
  if (icon === "cycling") drawing = (
    <>
      <circle cx="8" cy="23" r="6" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="25" cy="23" r="5" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="22" cy="5" r="3" />
      <path d="m8 23 6-10 6 5-3 6M14 13l4-4 6 5h5"
        fill="none" stroke="currentColor" strokeWidth="3.5" />
    </>
  );
  if (icon === "fitness") drawing = (
    <>
      <circle cx="16" cy="6" r="4" />
      <path d="m11 12 5 2 5-2 3 3 3-5-3-3 1-3 5 2 2 7-6 8-6-2v11h-8V19l-6 2-6-8 2-7 5-2 1 3-3 3 3 5Z" />
      <path d="M16 17v10m-5-5h10" fill="none" stroke="var(--background)" strokeWidth="1.5" />
    </>
  );
  if (icon === "football") drawing = (
    <>
      <defs><mask id={maskId}>
        <path d="M3 29C-1 12 12-1 29 3c4 17-9 30-26 26Z" fill="white" />
        <path d="m10 22 12-12M10 17l5 5M14 13l5 5M18 9l5 5M2 19l11 11M19 2l11 11"
          fill="none" stroke="black" strokeWidth="2" />
      </mask></defs>
      <rect width="32" height="32" mask={`url(#${maskId})`} />
    </>
  );
  if (icon === "kettlebell") drawing = (
    <>
      <path d="M8 14C-2-1 34-1 24 14" fill="none" stroke="currentColor" strokeWidth="5" />
      <path d="M9 11h14l6 13c2 6-5 7-13 7S1 30 3 24Z" />
    </>
  );
  if (icon === "jump-rope") drawing = (
    <>
      <path d="M7 23V11C7-2 29-2 29 11v11c0 11-17 11-17 0v-5"
        fill="none" stroke="currentColor" strokeWidth="3" />
      <rect x="3" y="19" width="7" height="12" rx="2" transform="rotate(12 6 25)" />
      <rect x="9" y="12" width="7" height="12" rx="2" transform="rotate(-12 12 18)" />
    </>
  );
  if (!drawing) return <CalendarDays aria-hidden="true" {...props} />;
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" {...props}>{drawing}</svg>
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
      <WorkoutIcon icon={workout.icon} className="workout-plan__icon" />
    </button>
  );
}
