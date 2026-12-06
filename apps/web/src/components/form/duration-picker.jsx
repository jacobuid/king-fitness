import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const rowHeight = 44;
const pad = (value) => String(value).padStart(2, "0");
const parts = (seconds) => ({
  hours: Math.floor(seconds / 3600),
  minutes: Math.floor(seconds / 60) % 60,
  seconds: seconds % 60,
});

function DurationWheel({ id, label, maximum, value, onChange }) {
  const viewport = useRef(null);
  const native = useRef(null);
  const initial = useRef(value);
  const options = Array.from({ length: maximum + 1 }, (_, number) => number);
  useEffect(() => {
    viewport.current.scrollTop = initial.current * rowHeight;
  }, []);

  function choose(number) {
    onChange(number);
    viewport.current.scrollTo({ top: number * rowHeight, behavior: "instant" });
  }

  return (
    <div className="duration-picker__column">
      <Label htmlFor={id} className="duration-picker__label">{label}</Label>
      <div className="duration-picker__wheel">
        <Select ref={native} id={id} className="duration-picker__native" size={5}
          value={value} onChange={(event) => choose(Number(event.target.value))}>
          {options.map((number) => <option key={number} value={number}>{number}</option>)}
        </Select>
        <div className="duration-picker__selection" aria-hidden="true" />
        <div ref={viewport} className="duration-picker__scroll" aria-hidden="true"
          onScroll={(event) => {
            const number = Math.max(0, Math.min(maximum,
              Math.round(event.currentTarget.scrollTop / rowHeight)));
            if (number !== value) onChange(number);
          }}>
          <div className="duration-picker__spacer" />
          {options.map((number) => <button key={number} type="button" tabIndex={-1}
            className="duration-picker__value" data-selected={number === value}
            onClick={() => { native.current.focus(); choose(number); }}>
            {pad(number)}
          </button>)}
          <div className="duration-picker__spacer" />
        </div>
      </div>
    </div>
  );
}

export function DurationPicker({ id, label, value, disabled, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => parts(Number(value) || 0));
  const current = parts(Number(value) || 0);
  const total = draft.hours * 3600 + draft.minutes * 60 + draft.seconds;
  function show() {
    if (disabled) return;
    setDraft(parts(Number(value) || 0));
    setOpen(true);
  }
  return (
    <>
      <Input id={id} aria-label={`${label} time`} aria-haspopup="dialog" readOnly
        disabled={disabled} value={disabled ? "" :
          `${pad(current.hours)}:${pad(current.minutes)}:${pad(current.seconds)}`}
        placeholder="00:00:00" className="cursor-pointer text-center tabular-nums"
        onClick={show} onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            show();
          }
        }} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="duration-picker"
          header={<>
            <DialogTitle>{label} time</DialogTitle>
            <DialogDescription>Scroll to choose hours, minutes, and seconds.</DialogDescription>
          </>}
          footer={<div className="grid grid-cols-2 gap-3">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="button" variant="primary-solid" disabled={total === 0}
              onClick={() => { onChange(String(total)); setOpen(false); }}>Set time</Button>
          </div>}>
          <div className="duration-picker__columns">
            {[["hours", "Hours", 23], ["minutes", "Minutes", 59], ["seconds", "Seconds", 59]]
              .map(([unit, title, maximum]) => <DurationWheel key={unit}
                id={`${id}-picker-${unit}`} label={title} maximum={maximum}
                value={draft[unit]} onChange={(number) => setDraft((previous) => ({
                  ...previous, [unit]: number,
                }))} />)}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
