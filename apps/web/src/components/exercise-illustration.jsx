import React, { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { ExerciseAnimation } from "@/components/exercise-animation";

const sequence = [0, 1, 2, 1];

export function ExerciseIllustration({ exercise, className, animate = false }) {
  if (exercise.sprite) {
    const { sprite } = exercise;
    const frame = Math.min(2, sprite.frameCount - 1);
    const position = sprite.frameCount > 1 ? frame / (sprite.frameCount - 1) * 100 : 0;
    return <div className={cn("exercise-illustration exercise-illustration--sprite", className)}>
      <ExerciseAnimation {...sprite} playing={animate}
        className={cn(
          !animate && "exercise-animation--still",
          animate && exercise.id === "lateral-shuffle" && "exercise-animation--shuffle",
          animate && exercise.id === "lunges" && /\/man-lunges\.png(?:\?|$)/.test(sprite.src) &&
            "exercise-animation--male-lunges",
          animate && exercise.id === "vertical-hopps" &&
            /\/man-vertical-hopps\.png(?:\?|$)/.test(sprite.src) &&
            "exercise-animation--male-hops",
        )}
        style={{ "--sprite-still-position": `${position}%` }}
        label={`${exercise.name} ${animate ? "movement demonstration" : "illustration"}`} />
    </div>;
  }
  return <ExerciseFrames key={exercise.images[0]} exercise={exercise}
    className={className} animate={animate} />;
}

function ExerciseFrames({ exercise, className, animate }) {
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!animate) return;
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
  }, [animate]);
  return (
    <div className={cn("exercise-illustration", className)} role="img"
      aria-label={`${exercise.name} ${animate ? "movement demonstration" : "illustration"}`}>
      {failed ? <div className="exercise-illustration__missing">
        <ImageOff aria-hidden="true" /><span>Illustration unavailable</span>
      </div> : exercise.images.map((src, index) => !animate && index !== 2 ? null : (
        <img key={src} src={src} alt="" aria-hidden="true"
          className="exercise-illustration__frame" data-active={!animate || frame === index}
          onError={() => setFailed(true)} />
      ))}
    </div>
  );
}
