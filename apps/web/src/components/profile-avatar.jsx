import React from "react";

export const profileAvatars = [
  { id: "man", label: "Man" },
  { id: "woman", label: "Woman" },
  { id: "boy", label: "Boy" },
  { id: "girl", label: "Girl" },
];

export function ProfileAvatar({ avatar = "man", className }) {
  const normalized = avatar === "lady" ? "woman" : avatar;
  const selected = profileAvatars.some((option) => option.id === normalized) ? normalized : "man";
  return (
    <span className={className}>
      <img
        src={`${import.meta.env.BASE_URL}images/trainer/${selected}-profile.png`}
        alt=""
      />
    </span>
  );
}
