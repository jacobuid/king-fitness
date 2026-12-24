import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronLeft, CirclePlus, Pencil, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { appConfig } from "@/lib/app-config";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ProfileAvatar } from "@/components/profile-avatar";
import { ProfileEditor } from "@/components/form/profile-editor";
import { ProfileUnlock } from "@/components/form/profile-unlock";
import { ProfileWizard } from "@/components/form/profile-wizard";
import { forgetProfile, rememberProfile } from "@/lib/remembered-profile";

export function ProfileSelection({ user, accountControl }) {
  const api = useApi();
  const location = useLocation();
  const navigate = useNavigate();
  const [ownerDetails, setOwnerDetails] = useState({});
  const [editing, setEditing] = useState(null);
  const [unlocking, setUnlocking] = useState(null);
  const [members, setMembers] = useState([]);
  const [selected, setSelected] = useState(
    location.state?.returnState?.profile?.id || `owner:${user.id}`,
  );
  const [loading, setLoading] = useState(appConfig.api.enabled);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteMode, setDeleteMode] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const base = import.meta.env.BASE_URL;
  const owner = {
    id: `owner:${user.id}`,
    name: user.name || user.email.split("@")[0],
    role: "Owner",
    ...ownerDetails,
  };
  const profiles = [owner, ...members.map((member) => ({ ...member, role: "Member" }))];

  useEffect(() => {
    if (!appConfig.api.enabled) return;
    let active = true;
    api("/api/profiles")
      .then((rows) => {
        if (!active) return;
        setOwnerDetails(rows.find((profile) => profile.role === "Owner") || {});
        setMembers(rows.filter((profile) => profile.role !== "Owner"));
      })
      .catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api]);

  function enterProfile(profile) {
    setSelected(profile.id);
    if (profile.hasPin) setUnlocking(profile);
    else finishSelection(profile);
  }

  function finishSelection(profile) {
    rememberProfile(user.id, profile.id);
    navigate("/page/home", { state: { profile } });
  }

  async function saveProfile(changes) {
    const updated = await api(`/api/profiles/${encodeURIComponent(editing.id)}`, {
      method: "PUT", json: changes,
    });
    if (editing.role === "Owner") setOwnerDetails(updated);
    else setMembers((current) => current.map((member) => member.id === updated.id ? updated : member));
  }

  async function createProfile(draft) {
    const created = await api("/api/profiles", { method: "POST", json: draft });
    setMembers((current) => [...current, created]);
  }

  async function deleteProfile() {
    if (!deleteTarget || deleteTarget.role === "Owner") return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/api/profiles/${encodeURIComponent(deleteTarget.id)}`, { method: "DELETE" });
      forgetProfile(user.id, deleteTarget.id);
      setMembers((current) => current.filter((member) => member.id !== deleteTarget.id));
      setSelected(owner.id);
      setDeleteTarget(null);
    } catch (failure) {
      setDeleteError(failure.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="login-page profiles"
      style={{
        "--login-mobile-background": `url("${base}images/bg-login-mobile.png")`,
        "--login-tablet-background": `url("${base}images/bg-login-tablet.png")`,
      }}
    >
      <div className="profiles__toolbar">{accountControl}</div>
      <main id="main" className="profiles__main profiles__main--selection">
        <div className="profiles__brand">
          <img className="profiles__logo" src={appConfig.logoUrl} alt={appConfig.name} />
        </div>
        <header className="profiles__heading">
          <Users aria-hidden="true" />
          <h1>Profiles</h1>
          <p>Select a profile to continue</p>
        </header>
        {loading && <p role="status">Loading profiles…</p>}
        {error && <p role="alert" className="profiles__error">{error}</p>}
        <div className="profiles__list" role="group" aria-label="Choose a profile">
          {profiles.map((profile) => {
            const active = selected === profile.id;
            return (
              <div
                key={profile.id}
                className={`profile-row ${active ? "profile-row--selected" : ""}`}
                onClick={() => enterProfile(profile)}
              >
                <Button
                  variant="ghost"
                  className="profile-row__select"
                  aria-pressed={active}
                  onClick={(event) => { event.stopPropagation(); enterProfile(profile); }}
                >
                <ProfileAvatar avatar={profile.avatar} className="profile-row__avatar" />
                <span className="profile-row__details">
                  <strong>{profile.name}</strong>
                  <span>{profile.role}</span>
                </span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="profile-row__indicator"
                  aria-label={`${deleteMode ? "Delete" : "Edit"} ${profile.name}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelected(profile.id);
                    if (deleteMode) {
                      setDeleteError("");
                      setDeleteTarget(profile);
                    } else {
                      setEditing(profile);
                    }
                  }}
                >
                  {deleteMode ? <Trash2 aria-hidden="true" /> : <Pencil aria-hidden="true" />}
                </Button>
              </div>
            );
          })}
        </div>
        <Button
          variant="outline"
          className="profiles__add"
          onClick={() => setCreating(true)}
        >
          <CirclePlus aria-hidden="true" /> Add Profile
        </Button>
        <div className="profiles__divider"><span>Manage</span></div>
        <div className="profiles__manage" aria-describedby="profile-management-note">
          <Button
            variant={deleteMode ? "secondary" : "warning"}
            size="sm"
            disabled={loading}
            aria-pressed={deleteMode}
            onClick={() => setDeleteMode((current) => !current)}
          >
            {deleteMode ? <Check aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
            {deleteMode ? "Done" : "Delete Profile"}
          </Button>
        </div>
        <p id="profile-management-note" className="sr-only">
          {deleteMode
            ? "Use the trash can beside a profile to confirm deletion. Select Done to finish."
            : "Use the pencil beside a profile to edit it."}
        </p>
      </main>
      {location.state?.changingProfile && (
        <Button asChild variant="secondary" className="profiles__back">
          <Link
            to={location.state.returnTo || "/page/private"}
            replace
            state={location.state.returnState || null}
          >
            <ChevronLeft aria-hidden="true" /> Back
          </Link>
        </Button>
      )}
      {editing && <ProfileEditor
        key={editing.id}
        profile={editing}
        onClose={() => setEditing(null)}
        onSave={saveProfile}
      />}
      {unlocking && <ProfileUnlock
        profile={unlocking}
        onClose={() => setUnlocking(null)}
        onUnlock={() => finishSelection(unlocking)}
      />}
      {creating && <ProfileWizard onClose={() => setCreating(false)} onCreate={createProfile} />}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        confirmLabel="Delete Profile"
        onConfirm={deleteProfile}
        busy={deleting}
        disabled={deleteTarget?.role === "Owner"}
        error={deleteError}
      >
        {deleteTarget?.role === "Owner"
          ? "The owner profile belongs to your account and cannot be deleted here. Select a member profile to delete."
          : `Delete ${deleteTarget?.name}'s profile? This will permanently remove their profile and saved progress. This cannot be undone.`}
      </ConfirmDialog>
    </div>
  );
}
