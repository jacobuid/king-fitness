import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { PinInput, emptyPin } from "@/components/ui/pin-input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useApi } from "@/hooks/use-api";
import { useFormValidation } from "@/hooks/use-form-validation";

export function ProfileUnlock({ profile, onClose, onUnlock }) {
  const api = useApi();
  const validate = useFormValidation();
  const [pin, setPin] = useState(emptyPin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/profiles/${encodeURIComponent(profile.id)}/unlock`, {
        method: "POST", json: { pin: pin.join("") },
      });
      onUnlock();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogTitle>Enter PIN</DialogTitle>
        <DialogDescription>Enter the PIN for {profile.name}.</DialogDescription>
        <form noValidate onSubmit={submit} className="grid gap-4">
          <PinInput id="unlock-pin" label="Profile PIN" value={pin}
            onChange={setPin} disabled={busy} required />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button disabled={busy}>{busy ? "Checking…" : "Continue"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
