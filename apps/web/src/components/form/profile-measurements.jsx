import React from "react";
import { CalendarDays, Ruler, Scale } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const poundsToKg = 0.45359237;
const display = (number) => number == null ? "" : String(Number(number.toFixed(1)));

function heightFields(height) {
  if (height == null) return { feet: "", inches: "", centimeters: "" };
  let feet = Math.floor(height / 12);
  let inches = Number((height - feet * 12).toFixed(1));
  if (inches >= 12) { feet++; inches = 0; }
  return { feet: String(feet), inches: String(inches), centimeters: display(height * 2.54) };
}

export function measurementDraft(profile = {}) {
  const metric = profile.measurementUnit === "metric";
  return {
    metric,
    weightLb: profile.weightLb ?? null,
    heightInches: profile.heightInches ?? null,
    weight: display(profile.weightLb == null ? null : profile.weightLb * (metric ? poundsToKg : 1)),
    ...heightFields(profile.heightInches),
    age: profile.age ?? "",
  };
}

export function measurementValues(draft) {
  return {
    weightLb: draft.weightLb,
    heightInches: draft.heightInches,
    age: draft.age === "" ? null : Number(draft.age),
    measurementUnit: draft.metric ? "metric" : "imperial",
  };
}

export function ProfileMeasurements({ value, onChange, idPrefix }) {
  function changeUnits(metric) {
    onChange({ ...value, metric,
      weight: display(value.weightLb == null ? null : value.weightLb * (metric ? poundsToKg : 1)),
      ...heightFields(value.heightInches),
    });
  }
  function weight(raw) {
    onChange({ ...value, weight: raw,
      weightLb: raw === "" ? null : Number(raw) / (value.metric ? poundsToKg : 1),
    });
  }
  function height(field, raw) {
    const next = { ...value, [field]: raw };
    if (value.metric) next.heightInches = raw === "" ? null : Number(raw) / 2.54;
    else if (next.feet === "" && next.inches === "") next.heightInches = null;
    else next.heightInches = Number(next.feet || 0) * 12 + Number(next.inches || 0);
    onChange(next);
  }
  return (
    <div className="profile-measurements">
      <div className="flex min-h-11 items-center gap-3">
        <Switch id={`${idPrefix}-metric`} checked={value.metric} onCheckedChange={changeUnits} />
        <Label htmlFor={`${idPrefix}-metric`}>Use metric (kg / cm)</Label>
      </div>
      <section className="grid gap-3">
        <h3 className="form-section__title">Weight</h3>
        <Label htmlFor={`${idPrefix}-weight`} className="sr-only">
          {value.metric ? "Kilograms (kg)" : "Pounds (lb)"}
        </Label>
        <Input id={`${idPrefix}-weight`} icon={Scale} type="number" inputMode="decimal"
          min={value.metric ? 0.5 : 1} max={value.metric ? 907.18 : 2000} step="any"
          placeholder={value.metric ? "Kilograms (kg)" : "Pounds (lb)"}
          value={value.weight} onChange={(event) => weight(event.target.value)} />
      </section>
      <section className="grid gap-3">
        <h3 className="form-section__title">Height</h3>
        {value.metric ? <div className="grid gap-3">
          <Label htmlFor={`${idPrefix}-centimeters`} className="sr-only">
            Centimeters (cm)
          </Label>
          <Input id={`${idPrefix}-centimeters`} icon={Ruler} type="number" inputMode="decimal"
            min={2.54} max={304.8} step="any" placeholder="Centimeters (cm)"
            value={value.centimeters} onChange={(event) => height("centimeters", event.target.value)} />
        </div> : <div className="grid grid-cols-2 gap-3">
          <div className="grid gap-3">
            <Label htmlFor={`${idPrefix}-feet`} className="sr-only">Feet (ft)</Label>
            <Input id={`${idPrefix}-feet`} icon={Ruler} type="number" inputMode="numeric"
              min={0} max={10} step={1} placeholder="Feet (ft)"
              value={value.feet} onChange={(event) => height("feet", event.target.value)} />
          </div>
          <div className="grid gap-3">
            <Label htmlFor={`${idPrefix}-inches`} className="sr-only">Inches (in)</Label>
            <Input id={`${idPrefix}-inches`} icon={Ruler} type="number" inputMode="decimal"
              min={0} max={Number(value.feet) === 10 ? 0 : 11.9} step="any" placeholder="Inches (in)"
              value={value.inches} onChange={(event) => height("inches", event.target.value)} />
          </div>
        </div>}
      </section>
      <section className="grid gap-3">
        <h3 className="form-section__title">Age</h3>
        <Label htmlFor={`${idPrefix}-age`} className="sr-only">Age (years)</Label>
        <Input id={`${idPrefix}-age`} icon={CalendarDays} type="number" inputMode="numeric"
          min={1} max={130} step={1} placeholder="Age (years)"
          value={value.age} onChange={(event) => onChange({ ...value, age: event.target.value })} />
      </section>
    </div>
  );
}
