import React, { useRef } from "react";
import { Input } from "@/components/ui/input";

export const emptyPin = () => ["", "", "", ""];

export function PinInput({
  id, label, value, onChange, disabled, required, describedBy, heading,
  requiredMessage = "Enter all four PIN digits.",
}) {
  const inputs = useRef([]);
  const completeRequired = required || value.some(Boolean);

  function change(index, digit) {
    if (!/^[0-9]?$/.test(digit)) return;
    const next = [...value];
    next[index] = digit;
    onChange(next);
    if (digit && index < 3) inputs.current[index + 1]?.focus();
  }

  function paste(event, index) {
    event.preventDefault();
    const digits = event.clipboardData.getData("text").trim();
    if (!/^[0-9]{1,4}$/.test(digits)) return;
    const start = digits.length === 4 ? 0 : index;
    const next = [...value];
    for (let offset = 0; offset < digits.length && start + offset < 4; offset++) {
      next[start + offset] = digits[offset];
    }
    onChange(next);
    inputs.current[Math.min(start + digits.length, 3)]?.focus();
  }

  return (
    <fieldset className="grid w-full min-w-0 gap-3" disabled={disabled} aria-describedby={describedBy}>
      <legend className="mb-3 text-sm font-medium">
        {heading ? <h3 className="form-section__title">{label}</h3> : label}
      </legend>
      <div className="grid w-full grid-cols-4 gap-3">
        {value.map((digit, index) => (
          <Input
            key={index}
            ref={(element) => { inputs.current[index] = element; }}
            id={`${id}-${index + 1}`}
            aria-label={`${label} digit ${index + 1}`}
            data-validation-label={label}
            type="password"
            inputMode="numeric"
            autoComplete="off"
            pattern="[0-9]"
            maxLength={1}
            required={completeRequired}
            data-required-message={requiredMessage}
            data-pattern-message="Use numbers only for your PIN."
            className="aspect-square h-auto max-h-24 min-h-12 w-full min-w-0 p-0 text-center text-2xl md:text-2xl"
            value={digit}
            onFocus={(event) => event.target.select()}
            onChange={(event) => change(index, event.target.value)}
            onPaste={(event) => paste(event, index)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && !digit && index > 0) {
                event.preventDefault();
                change(index - 1, "");
                inputs.current[index - 1]?.focus();
              } else if (event.key === "ArrowLeft" && index > 0) {
                event.preventDefault();
                inputs.current[index - 1]?.focus();
              } else if (event.key === "ArrowRight" && index < 3) {
                event.preventDefault();
                inputs.current[index + 1]?.focus();
              }
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
