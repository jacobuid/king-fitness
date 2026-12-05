import React from "react";
import { Check } from "lucide-react";

export function WizardProgress({ steps, currentStep }) {
  return (
    <ol className="wizard-progress" aria-label="Profile creation progress">
      {steps.map((step, index) => (
        <li
          key={step.id}
          aria-current={index === currentStep ? "step" : undefined}
          className={[
            "wizard-progress__step",
            index < currentStep ? "wizard-progress__step--complete" : "",
            index === currentStep ? "wizard-progress__step--current" : "",
          ].filter(Boolean).join(" ")}
        >
          <span className="wizard-progress__circle" aria-hidden="true">
            {index < currentStep ? <Check /> : index + 1}
          </span>
          <span className="wizard-progress__label">{step.label}</span>
          {index < currentStep && <span className="sr-only"> completed</span>}
        </li>
      ))}
    </ol>
  );
}
