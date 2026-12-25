import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useApi } from "@/hooks/use-api";
import { elapsedSeconds, workoutReducer } from "@/lib/workout-runner";

function restore(key) {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key));
    if (stored?.session?.id && Array.isArray(stored.session.exercises) &&
      stored.session.exercises.length && typeof stored.startedAt === "number" && stored.stats) return stored;
  } catch { /* A cleared or unavailable storage starts a new workout. */ }
  return null;
}

export function useWorkoutSession(profile) {
  const api = useApi();
  const key = `king-fitness:workout-run:${profile.id}`;
  const [run, dispatch] = useReducer(workoutReducer, key, restore);
  const [now, setNow] = useState(Date.now);
  const [ready, setReady] = useState(!run);
  const [starting, setStarting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const saveLock = useRef(false);
  const resumedId = useRef(run?.session.id);
  const active = Boolean(run && run.phase !== "complete");

  useEffect(() => {
    const id = resumedId.current;
    if (!id) return;
    let active = true;
    api(`/api/workout-runs/${encodeURIComponent(id)}?${new URLSearchParams({ profileId: profile.id })}`)
      .then((session) => {
        if (!active) return;
        if (session.status === "abandoned") dispatch({ type: "clear" });
        else if (session.status === "completed") {
          dispatch({ type: "restore-completed", session, now: Date.now() });
          setSaved(true);
        }
        setReady(true);
      }).catch((failure) => {
        if (!active) return;
        if (failure.status === 404) { dispatch({ type: "clear" }); setReady(true); }
        else setError(failure.message);
      });
    return () => { active = false; };
  }, [api, profile.id]);

  useEffect(() => {
    if (!ready) return;
    try {
      if (run) sessionStorage.setItem(key, JSON.stringify(run));
      else sessionStorage.removeItem(key);
    } catch { /* Storage is optional; an active workout still works. */ }
  }, [key, ready, run]);

  useEffect(() => {
    if (!active || !ready) return;
    function tick() {
      const time = Date.now();
      setNow(time);
      dispatch({ type: "tick", now: time });
    }
    tick();
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [active, ready]);

  useEffect(() => {
    if (!active) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  const save = useCallback(async (finished) => {
    if (saveLock.current) return;
    saveLock.current = true;
    setSaving(true);
    setError("");
    try {
      await api(`/api/workout-runs/${encodeURIComponent(finished.session.id)}/complete`, {
        method: "POST", json: {
          profileId: profile.id, durationSeconds: elapsedSeconds(finished, finished.endedAt),
          exercisesCompleted: finished.stats.exercises, setsCompleted: finished.stats.sets,
          repsCompleted: finished.stats.reps,
        },
      });
      setSaved(true);
    } catch (failure) { setError(failure.message); }
    finally { saveLock.current = false; setSaving(false); }
  }, [api, profile.id]);

  useEffect(() => {
    if (ready && run?.phase === "complete" && !saved) save(run);
  }, [ready, run, saved, save]);

  async function start(workout) {
    if (starting || !workout.exercises.length) return;
    setStarting(true);
    setError("");
    try {
      const session = await api("/api/workout-runs", {
        method: "POST", json: { profileId: profile.id, workoutId: workout.id },
      });
      setSaved(false);
      setReady(true);
      const started = Date.now();
      setNow(started);
      dispatch({ type: "start", session, now: started });
    } catch (failure) { setError(failure.message); }
    finally { setStarting(false); }
  }

  async function abandon() {
    setError("");
    try {
      await api(`/api/workout-runs/${encodeURIComponent(run.session.id)}/abandon`, {
        method: "POST", json: { profileId: profile.id },
      });
      dispatch({ type: "clear" });
      setError("");
      return true;
    } catch (failure) { setError(failure.message); return false; }
  }

  return { run, now, ready, starting, saving, saved, error, start, abandon,
    action: (type) => dispatch({ type, now: Date.now() }),
    retrySave: () => save(run),
    finish: () => { dispatch({ type: "clear" }); setSaved(false); setError(""); },
  };
}
