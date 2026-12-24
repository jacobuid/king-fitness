import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ProfileUnlock } from "@/components/form/profile-unlock";
import { useApi } from "@/hooks/use-api";
import { appConfig } from "@/lib/app-config";
import { forgetProfile, readRememberedProfile } from "@/lib/remembered-profile";

export function RestoreProfile({ user, destination = "/page/home", fallback }) {
  const api = useApi();
  const [profileId] = useState(() => readRememberedProfile(user.id));
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [missing, setMissing] = useState(!profileId);
  const [unlocked, setUnlocked] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!profileId) return;
    let active = true;
    setError("");
    async function restore() {
      try {
        const rows = appConfig.api.enabled ? await api("/api/profiles") : [];
        if (!active) return;
        const ownerId = `owner:${user.id}`;
        const saved = rows.find((row) => row.id === profileId) || (profileId === ownerId ? {
          id: ownerId, name: user.name || user.email.split("@")[0], role: "Owner",
        } : null);
        if (saved) setProfile(saved);
        else {
          forgetProfile(user.id, profileId);
          setMissing(true);
        }
      } catch (failure) { if (active) setError(failure.message); }
    }
    restore();
    return () => { active = false; };
  }, [api, profileId, user.id, user.name, user.email, revision]);

  function chooseAnotherProfile() {
    forgetProfile(user.id, profileId);
    setMissing(true);
  }

  if (missing) return fallback;
  if (profile && (!profile.hasPin || unlocked)) {
    return <Navigate to={destination} replace state={{ profile }} />;
  }
  return (
    <div className="m-auto grid gap-4 p-6 text-center">
      {error ? <>
        <p role="alert">{error}</p>
        <Button variant="secondary" onClick={() => setRevision((value) => value + 1)}>Retry</Button>
      </> : <p role="status">{profile ? `Continue as ${profile.name}` : "Restoring your profile…"}</p>}
      <Button variant="secondary" onClick={chooseAnotherProfile}>Choose another profile</Button>
      {profile?.hasPin && <ProfileUnlock profile={profile} onClose={chooseAnotherProfile}
        onUnlock={() => setUnlocked(true)} />}
    </div>
  );
}
