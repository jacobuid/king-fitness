export function fieldLabel(field) {
  return field.dataset.validationLabel || field.labels?.[0]?.textContent.trim()
    || field.getAttribute("aria-label") || field.placeholder || field.name || "this field";
}

export function validationMessage(field) {
  const label = fieldLabel(field);
  const validity = field.validity;
  if (validity.valueMissing) {
    return field.dataset.requiredMessage || (field.type === "radio"
      ? `Choose ${label}.` : `Enter ${label.toLowerCase()}.`);
  }
  if (validity.typeMismatch && field.type === "email") return "Enter a valid email address.";
  if (validity.rangeUnderflow) return `${label} must be at least ${field.min}.`;
  if (validity.rangeOverflow) return `${label} must be ${field.max} or less.`;
  if (validity.stepMismatch) return `Enter a valid number for ${label.toLowerCase()}.`;
  if (validity.tooShort) return `${label} must have at least ${field.minLength} characters.`;
  if (validity.tooLong) return `${label} must have no more than ${field.maxLength} characters.`;
  if (validity.patternMismatch) {
    return field.dataset.patternMessage || field.title || `Check ${label.toLowerCase()}.`;
  }
  return `Enter a valid value for ${label.toLowerCase()}.`;
}

