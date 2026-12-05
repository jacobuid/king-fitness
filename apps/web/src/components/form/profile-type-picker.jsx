import React, { useEffect } from "react";
import { Check } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Carousel } from "@/components/ui/carousel";
import { ProfileAvatar, profileAvatars } from "@/components/profile-avatar";

export function ProfileTypePicker({ value, onChange }) {
  useEffect(() => {
    if (!value) onChange(profileAvatars[0].id);
  }, [value, onChange]);

  return (
    <fieldset className="avatar-picker">
      <legend className="avatar-picker__title">
        <h3 className="form-section__title">Choose an avatar</h3>
      </legend>
      <Carousel
        items={profileAvatars}
        value={value}
        onValueChange={onChange}
        label="Profile avatars"
        previousLabel="Previous avatar"
        nextLabel="Next avatar"
        fadeEdges
        renderItem={(option, { selected: active }) => (
          <Label className={`avatar-picker__item ${active ? "avatar-picker__item--selected" : ""}`}>
            <input
              type="radio" name="profile-avatar" value={option.id}
              data-required-message="Choose an avatar."
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="sr-only" required
            />
            <span className="avatar-picker__frame">
              <ProfileAvatar avatar={option.id} className="avatar-picker__image" />
              {active && <span className="avatar-picker__check"><Check aria-hidden="true" /></span>}
            </span>
            <span className="avatar-picker__name">{option.label}</span>
          </Label>
        )}
      />
      <p className="avatar-picker__hint">Swipe to choose.</p>
    </fieldset>
  );
}
