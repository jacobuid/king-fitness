import React from "react";
import { Activity, Check, Dumbbell, Flame, HeartPulse } from "lucide-react";
import { Label } from "@/components/ui/label";

const goals = [
  { id: "build-muscle", label: "Build muscle", icon: Dumbbell },
  { id: "lose-weight", label: "Lose weight", icon: Flame },
  { id: "improve-fitness", label: "Improve fitness", icon: Activity },
  { id: "get-healthier", label: "Get healthier", icon: HeartPulse },
];

export function ProfileGoalPicker({ value, onChange }) {
  return (
    <fieldset className="goal-picker">
      <legend className="sr-only">Goals</legend>
      {goals.map(({ id, label, icon: Icon }) => (
        <Label key={id} className="goal-picker__option">
          <input type="checkbox" name="profile-goals" value={id} checked={value.includes(id)}
            data-validation-label="Goals"
            data-required-message="Choose at least one goal."
            required={value.length === 0}
            onChange={() => onChange(value.includes(id)
              ? value.filter((goal) => goal !== id) : [...value, id])} className="sr-only" />
          <Icon className="goal-picker__icon" aria-hidden="true" />
          <span className="goal-picker__label">{label}</span>
          <span className="goal-picker__indicator" aria-hidden="true">
            {value.includes(id) && <Check />}
          </span>
        </Label>
      ))}
    </fieldset>
  );
}
