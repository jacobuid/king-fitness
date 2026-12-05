import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/hooks/use-api";
import { useToast } from "@/components/ui/toast";

export function useExerciseLibrary(profile) {
  const api = useApi();
  const { notify } = useToast();
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState([]);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((current) => current + 1), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ profileId: profile.id, avatar: profile.avatar || "man" });
    api(`/api/exercises?${query}`).then((rows) => {
      if (active) setExercises(rows);
    }).catch((failure) => {
      if (active) setError(failure.message);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, profile.id, profile.avatar, revision]);

  async function toggleFavorite(exercise) {
    if (pending.includes(exercise.id)) return;
    setPending((current) => [...current, exercise.id]);
    try {
      const result = await api(`/api/exercises/${encodeURIComponent(exercise.id)}/favorite`, {
        method: "PUT", json: { profileId: profile.id, favorite: !exercise.favorite },
      });
      setExercises((current) => current.map((item) => item.id === exercise.id
        ? { ...item, favorite: result.favorite } : item));
    } catch (failure) {
      notify({ title: "Favorites", message: failure.message });
    } finally {
      setPending((current) => current.filter((id) => id !== exercise.id));
    }
  }
  return { exercises, loading, error, reload, toggleFavorite, pending };
}
