import React, { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

const sequence = [0, 1, 2, 1];

export function ExerciseIllustration({ exercise, className }) {
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let timer;
    let index = 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function synchronize() {
      clearInterval(timer);
      if (document.hidden || reducedMotion.matches) return;
      timer = setInterval(() => {
        index = (index + 1) % sequence.length;
        setFrame(sequence[index]);
      }, 700);
    }
    synchronize();
    document.addEventListener("visibilitychange", synchronize);
    reducedMotion.addEventListener("change", synchronize);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", synchronize);
      reducedMotion.removeEventListener("change", synchronize);
    };
  }, []);
  return (
    <div className={cn("exercise-illustration", className)} role="img"
      aria-label={`${exercise.name} movement demonstration`}>
      {failed ? <div className="exercise-illustration__missing">
        <ImageOff aria-hidden="true" /><span>Illustration unavailable</span>
      </div> : exercise.images.map((src, index) => (
        <img key={src} src={src} alt="" aria-hidden="true"
          className="exercise-illustration__frame" data-active={frame === index}
          onError={() => setFailed(true)} />
      ))}
    </div>
  );
}
