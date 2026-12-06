import { useCallback, useEffect, useState } from "react";
import { useApi } from "@/hooks/use-api";

export function useWorkouts(profile) {
  const api = useApi();
  const [workouts, setWorkouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api(`/api/plans?${new URLSearchParams({ profileId: profile.id })}`)
      .then((rows) => { if (active) setWorkouts(rows); })
      .catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, profile.id, revision]);
  return { workouts, loading, error, reload };
}
