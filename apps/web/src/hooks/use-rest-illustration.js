import { useEffect, useState } from "react";
import { useApi } from "@/hooks/use-api";

export function useRestIllustration(profile, enabled) {
  const api = useApi();
  const [loaded, setLoaded] = useState(null);
  const avatar = profile.avatar || "man";
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function load() {
      try {
        const query = new URLSearchParams({ profileId: profile.id, avatar });
        const illustration = await api(`/api/exercises/rest?${query}`);
        if (!active) return;
        const preload = new Image();
        preload.src = illustration.sprite.src;
        setLoaded({ profileId: profile.id, avatar, illustration });
      } catch {
        // Missing artwork must never interrupt workout timers or completion.
      }
    }
    load();
    const timer = setInterval(load, 240000);
    return () => { active = false; clearInterval(timer); };
  }, [api, profile.id, avatar, enabled]);
  return loaded?.profileId === profile.id && loaded.avatar === avatar ? loaded.illustration : null;
}
