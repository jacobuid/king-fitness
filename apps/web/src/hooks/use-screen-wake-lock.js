import { useEffect } from "react";

export function useScreenWakeLock(enabled) {
  useEffect(() => {
    if (!enabled || !navigator.wakeLock?.request) return;
    let disposed = false;
    let pageActive = true;
    let pending = false;
    let lock = null;

    function release() {
      const current = lock;
      lock = null;
      current?.release().catch(() => {});
    }

    async function acquire() {
      if (disposed || !pageActive || pending || (lock && !lock.released) ||
        document.visibilityState !== "visible") return;
      pending = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed || !pageActive || document.visibilityState !== "visible") {
          await next.release();
          return;
        }
        lock = next;
        next.addEventListener("release", () => {
          if (lock === next) lock = null;
        }, { once: true });
      } catch {
        // The OS may refuse a wake lock; never interrupt the workout or retry in a loop.
      } finally { pending = false; }
    }

    function visibilityChanged() {
      if (document.visibilityState === "visible") acquire();
      else release();
    }
    function pageHidden() {
      pageActive = false;
      release();
    }
    function pageShown() {
      pageActive = true;
      acquire();
    }

    acquire();
    document.addEventListener("visibilitychange", visibilityChanged);
    window.addEventListener("focus", acquire);
    window.addEventListener("pagehide", pageHidden);
    window.addEventListener("pageshow", pageShown);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("focus", acquire);
      window.removeEventListener("pagehide", pageHidden);
      window.removeEventListener("pageshow", pageShown);
      release();
    };
  }, [enabled]);
}
