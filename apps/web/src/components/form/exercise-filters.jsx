import React from "react";
import { Search, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const filters = [
  { key: "muscle", label: "Muscle group", all: "All muscles",
    options: ["Legs", "Chest", "Back", "Shoulders", "Arms", "Core"] },
  { key: "equipment", label: "Equipment", all: "All equipment",
    options: ["Bodyweight", "Dumbbells", "Barbell", "Kettlebell", "Machines", "Resistance band"] },
  { key: "difficulty", label: "Difficulty", all: "All levels",
    options: ["Beginner", "Intermediate", "Advanced"] },
];

export function ExerciseFilters({ value, onChange }) {
  const update = (key, next) => onChange({ ...value, [key]: next });
  return (
    <div className="exercise-filters">
      <Label htmlFor="exercise-search" className="sr-only">Search exercises</Label>
      <Input id="exercise-search" icon={Search} placeholder="Search exercises or muscles"
        value={value.query} onChange={(event) => update("query", event.target.value)} />
      <div className="exercise-filters__selectors">
        {filters.map(({ key, label, all, options }) => (
          <div key={key} className="min-w-0">
            <Label htmlFor={`exercise-filter-${key}`} className="sr-only">{label}</Label>
            <Select id={`exercise-filter-${key}`} value={value[key]}
              onChange={(event) => update(key, event.target.value)}>
              <option value="">{all}</option>
              {options.map((option) => <option key={option}>{option}</option>)}
            </Select>
          </div>
        ))}
      </div>
      <Button variant="secondary" size="sm" className="justify-self-start"
        aria-pressed={value.favorites} onClick={() => update("favorites", !value.favorites)}>
        <Star aria-hidden="true" fill={value.favorites ? "currentColor" : "none"} />Favorites
      </Button>
    </div>
  );
}
