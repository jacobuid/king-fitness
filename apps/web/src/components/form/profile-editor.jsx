import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PinInput, emptyPin } from "@/components/ui/pin-input";
import { ProfileTypePicker } from "@/components/form/profile-type-picker";
import { ProfileMeasurements, measurementDraft, measurementValues } from "@/components/form/profile-measurements";
import { UserRound } from "lucide-react";
import { useFormValidation } from "@/hooks/use-form-validation";

export function ProfileEditor({ profile, onClose, onSave }) {
  const validate = useFormValidation();
  const [name, setName] = useState(profile.name);
  const [measurements, setMeasurements] = useState(() => measurementDraft(profile));
  const [avatar, setAvatar] = useState(
    profile.avatar === "lady" ? "woman" : profile.avatar || "man",
  );
  const [pin, setPin] = useState(emptyPin);
  const [removePin, setRemovePin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event) {
    event.preventDefault();
    if (!validate(event.currentTarget)) return;
    setBusy(true);
    setError("");
    try {
      const changes = { name: name.trim(), avatar, ...measurementValues(measurements) };
      if (removePin) changes.pin = null;
      else if (pin.some(Boolean)) changes.pin = pin.join("");
      await onSave(changes);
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
        header={<>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Make this profile your own.</DialogDescription>
        </>}
        footer={<div className="grid grid-cols-2 gap-3">
          <Button className="w-full" variant="outline" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button className="w-full" type="submit" form="profile-editor" disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>}
      >
        <form noValidate id="profile-editor" onSubmit={save} className="profile-editor">
          <fieldset disabled={busy} className="grid gap-8">
            <section className="grid gap-3">
              <h3 className="form-section__title">Change name</h3>
              <Label htmlFor="profile-name" className="sr-only">Name</Label>
              <Input
                icon={UserRound}
                id="profile-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                pattern=".*\S.*"
                maxLength={40}
                autoComplete="off"
              />
            </section>
            <ProfileMeasurements idPrefix="edit-profile" value={measurements} onChange={setMeasurements} />
            <ProfileTypePicker value={avatar} onChange={setAvatar} />
            <section className="grid gap-3">
              <PinInput
                id="profile-pin"
                heading
                label={profile.hasPin ? "Change PIN" : "Set a PIN (optional)"}
                value={pin}
                onChange={setPin}
                disabled={removePin}
                describedBy="profile-pin-help"
              />
              <p id="profile-pin-help" className="text-sm text-muted-foreground">
                Use exactly 4 digits. This is separate from your account password.
              </p>
              {profile.hasPin && <Button
                type="button"
                variant="outline"
                aria-pressed={removePin}
                onClick={() => { setRemovePin(!removePin); setPin(emptyPin()); }}
              >
                {removePin ? "Keep current PIN" : "Remove PIN"}
              </Button>}
            </section>
          </fieldset>
          {error && <p role="alert" className="mt-5 text-sm text-destructive">{error}</p>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
