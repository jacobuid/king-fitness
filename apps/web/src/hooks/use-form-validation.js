import { useCallback, useEffect, useRef } from "react";
import { useToast } from "@/components/ui/toast";
import { fieldLabel, validationMessage } from "@/lib/form-validation";

export function useFormValidation() {
  const { notify, dismiss } = useToast();
  const lastToast = useRef(null);
  useEffect(() => () => { if (lastToast.current) dismiss(lastToast.current); }, [dismiss]);
  return useCallback((form, { fields, duration = 6000, autoClose = true } = {}) => {
    const controls = fields || [...form.elements];
    const invalid = controls.find((field) => field.willValidate && !field.validity.valid);
    for (const field of controls) {
      if (field.willValidate) {
        if (field.validity.valid) field.removeAttribute("aria-invalid");
        else field.setAttribute("aria-invalid", "true");
      }
    }
    if (!invalid) {
      if (lastToast.current) dismiss(lastToast.current);
      lastToast.current = null;
      return true;
    }
    invalid.focus();
    lastToast.current = notify({
      title: fieldLabel(invalid),
      message: validationMessage(invalid),
      duration,
      autoClose,
      replace: "form-validation",
    });
    return false;
  }, [notify, dismiss]);
}
