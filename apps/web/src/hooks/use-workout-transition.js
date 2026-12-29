import { useLayoutEffect, useRef, useState } from "react";

export function useWorkoutTransition(action) {
  const container = useRef(null);
  const locked = useRef(false);
  const [revision, setRevision] = useState(0);
  const [transitioning, setTransitioning] = useState(false);

  useLayoutEffect(() => {
    if (!revision) return;
    let active = true;
    const animations = [];
    const targets = container.current?.querySelectorAll(
      ".workout-active__exercise-heading, .workout-active__media, .workout-flow--completed",
    ) || [];
    for (const target of targets) {
      if (typeof target.animate !== "function") continue;
      try {
        animations.push(target.animate([
          { opacity: 0.15, transform: "translateX(18px)" },
          { opacity: 1, transform: "translateX(0)" },
        ], { duration: 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }));
      } catch { /* An unsupported animation must never block workout progression. */ }
    }
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!active) return;
      locked.current = false;
      setTransitioning(false);
    });
    return () => {
      active = false;
      animations.forEach((animation) => animation.cancel());
    };
  }, [revision]);

  function advance(type) {
    const progressing = type === "complete" || type === "continue";
    if (progressing && locked.current) return;
    action(type);
    if (!progressing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    locked.current = true;
    setTransitioning(true);
    setRevision((value) => value + 1);
  }

  return { container, transitioning, advance };
}
