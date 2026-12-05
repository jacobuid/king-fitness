import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ProfileTypePicker } from "@/components/form/profile-type-picker";
import { PinInput, emptyPin } from "@/components/ui/pin-input";
import { Checkbox } from "@/components/ui/checkbox";
import { WizardProgress } from "@/components/ui/wizard-progress";
import { UserRound } from "lucide-react";
import { ProfileGoalPicker } from "@/components/form/profile-goal-picker";
import { ProfileMeasurements, measurementDraft, measurementValues } from "@/components/form/profile-measurements";
import { useFormValidation } from "@/hooks/use-form-validation";

const steps = [
  { id: "name", label: "Name", title: "What's your name?",
    description: "This will be your fitness profile name." },
  { id: "pin", label: "PIN", title: "Set your profile PIN",
    description: "Use four digits, or choose not to use a PIN." },
  { id: "avatar", label: "Avatar", title: "Choose your avatar",
    description: "Pick the face of your fitness profile." },
  { id: "goal", label: "Goals", title: "What are your goals?",
    description: "Choose one or more goals." },
];

export function ProfileWizard({ onClose, onCreate }) {
  const validate = useFormValidation();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [measurements, setMeasurements] = useState(measurementDraft);
  const [pin, setPin] = useState(emptyPin);
  const [noPin, setNoPin] = useState(false);
  const [avatar, setAvatar] = useState("");
  const [goals, setGoals] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef(null);

  useEffect(() => {
    const input = form.current?.querySelector('input[type="radio"]:checked:not(:disabled)')
      || form.current?.querySelector('input:not(:disabled):not([type="checkbox"]):not([type="hidden"])');
    input?.focus({ preventScroll: true });
  }, [step]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!validate(event.currentTarget)) return;
    setError("");
    if (step < steps.length - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      await onCreate({ name: name.trim(), pin: noPin ? null : pin.join(""), avatar, goals,
        ...measurementValues(measurements) });
      onClose();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent
        fullscreen
        className="profile-wizard"
        header={<>
          <DialogTitle className="profile-wizard__heading">Create profile</DialogTitle>
          <DialogDescription className="sr-only">Create your fitness profile.</DialogDescription>
          <WizardProgress steps={steps} currentStep={step} />
          <p role="status" className="sr-only">
            Step {step + 1} of {steps.length} — {steps[step].label}
          </p>
        </>}
        footer={<div className="profile-wizard__actions">
          <Button
            variant="outline"
            disabled={busy || step === 0}
            onClick={() => { setError(""); setStep(step - 1); }}
          >Previous</Button>
          <Button
            type="submit"
            form="profile-wizard"
            variant={step === steps.length - 1 ? "primary-solid" : "default"}
            disabled={busy}
          >
            {busy ? "Creating…" : step === steps.length - 1 ? "Create" : "Next"}
          </Button>
        </div>}
      >
        <form noValidate ref={form} id="profile-wizard" onSubmit={submit} className="profile-editor">
          <div className="profile-wizard__intro">
            <h3 className="profile-wizard__question">{steps[step].title}</h3>
            <p className="profile-wizard__description">{steps[step].description}</p>
          </div>
          <fieldset disabled={busy} className="grid gap-4">
            {step === 0 && <>
              <Label htmlFor="new-profile-name" className="sr-only">Name</Label>
                <Input
                  icon={UserRound}
                  id="new-profile-name"
                  placeholder="Profile name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={40}
                  pattern=".*\S.*"
                  autoComplete="off"
                />
              <ProfileMeasurements
                idPrefix="new-profile"
                value={measurements}
                onChange={setMeasurements}
              />
            </>}
            {step === 1 && <>
              <PinInput
                id="new-profile-pin"
                label="PIN (optional)"
                value={pin}
                onChange={setPin}
                disabled={noPin}
                required={!noPin}
                requiredMessage={'Enter all four digits, or check "Do not use a PIN".'}
              />
              <div className="flex min-h-11 items-center justify-center gap-3">
                <Checkbox
                  id="no-profile-pin"
                  checked={noPin}
                  onCheckedChange={(checked) => { setNoPin(checked === true); setPin(emptyPin()); }}
                />
                <Label htmlFor="no-profile-pin">Do not use a PIN</Label>
              </div>
            </>}
            {step === 2 && <ProfileTypePicker value={avatar} onChange={setAvatar} />}
            {step === 3 && <ProfileGoalPicker value={goals} onChange={setGoals} />}
          </fieldset>
          {error && <p role="alert" className="mt-5 text-sm text-destructive">{error}</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
