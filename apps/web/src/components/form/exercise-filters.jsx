import React, { useState } from "react";
import { BicepsFlexed, ChartNoAxesColumnIncreasing, Dumbbell, Funnel, Search, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription,
  SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const filters = [
  { key: "muscle", label: "Muscles", icon: BicepsFlexed,
    options: ["Legs", "Chest", "Back", "Shoulders", "Arms", "Core"] },
  { key: "equipment", label: "Equipment", icon: Dumbbell,
    options: ["Bodyweight", "Dumbbells", "Barbell", "Kettlebell", "Machines", "Resistance band"] },
  { key: "difficulty", label: "Difficulty", icon: ChartNoAxesColumnIncreasing,
    options: ["Beginner", "Intermediate", "Advanced"] },
];

export function ExerciseFilters({ value, onChange }) {
  const [expanded, setExpanded] = useState(false);
  const update = (key, next) => onChange({ ...value, [key]: next });
  return (
    <div className="exercise-filters">
      <Label htmlFor="exercise-search" className="sr-only">Search exercises</Label>
      <div className="exercise-filters__search">
        <Input id="exercise-search" icon={Search} placeholder="Search exercises or muscles"
          value={value.query} onChange={(event) => update("query", event.target.value)} />
        <Button variant={expanded ? "primary-solid" : "secondary"} size="icon"
          className="exercise-filters__toggle" aria-label={expanded ? "Hide filters" : "Show filters"}
          aria-expanded={expanded} aria-controls="exercise-filter-controls"
          onClick={() => setExpanded((current) => !current)}>
          <Funnel aria-hidden="true" />
        </Button>
      </div>
      <div id="exercise-filter-controls" className="exercise-filters__selectors" hidden={!expanded}>
        {filters.map(({ key, label, options, icon: Icon }) => {
          const selected = Array.isArray(value[key]) ? value[key] : value[key] ? [value[key]] : [];
          return <Sheet key={key}>
            <SheetTrigger asChild>
              <Button className="exercise-filters__trigger" aria-label={`Filter by ${label.toLowerCase()}`}>
                <Icon aria-hidden="true" />
                <span>{label}</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" closeLabel="Close filters" className="exercise-filters__drawer">
              <SheetTitle className="app-dialog__title pr-10">{label}</SheetTitle>
              <SheetDescription className="text-muted-foreground">
                Choose one or more. Tap again to deselect.
              </SheetDescription>
              <div className="exercise-filters__options" role="group" aria-label={label}>
                {options.map((option) => {
                  const active = selected.includes(option);
                  return <Button key={option} variant={active ? "primary-solid" : "secondary"}
                    aria-pressed={active} onClick={() => update(key, active
                      ? selected.filter((item) => item !== option) : [...selected, option])}>
                    {option}
                  </Button>;
                })}
              </div>
              <div className="exercise-filters__actions">
                <Button variant="secondary" onClick={() => update(key, [])}>Clear</Button>
                <SheetClose asChild><Button variant="primary-solid">Done</Button></SheetClose>
              </div>
            </SheetContent>
          </Sheet>;
        })}
        <Button variant={value.favorites ? "primary-solid" : "default"}
          className="exercise-filters__trigger" aria-pressed={value.favorites}
          onClick={() => update("favorites", !value.favorites)}>
          <Star aria-hidden="true" fill={value.favorites ? "currentColor" : "none"} />
          <span>Favorites</span>
        </Button>
      </div>
    </div>
  );
}
