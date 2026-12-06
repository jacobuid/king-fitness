import React, { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

export function ExerciseAnimation({
  src, frameCount, frameWidth, frameHeight, duration = 1000,
  playing = true, reverse = false, loop = true,
  frameSequence,
  label = "Exercise demonstration", className, style,
}) {
  if (typeof src !== "string" || !src || !Number.isInteger(frameCount) || frameCount < 1 ||
    !Number.isFinite(frameWidth) || frameWidth <= 0 || !Number.isFinite(frameHeight) ||
    frameHeight <= 0 || !Number.isFinite(duration) || duration <= 0) {
    throw new Error("ExerciseAnimation needs a source, positive frame dimensions and duration, and an integer frame count.");
  }
  if (frameSequence !== undefined && (!Array.isArray(frameSequence) || frameSequence.length === 0 ||
    frameSequence.some((frame) => !Number.isInteger(frame) || frame < 1 || frame > frameCount))) {
    throw new Error("frameSequence must contain frame numbers between 1 and frameCount.");
  }
  return <SpriteAnimation key={`${src}:${frameCount}:${frameWidth}:${frameHeight}`}
    src={src} frameCount={frameCount} frameWidth={frameWidth} frameHeight={frameHeight}
    duration={duration} playing={playing} reverse={reverse} loop={loop} frameSequence={frameSequence}
    label={label} className={className} style={style} />;
}

function SpriteAnimation({
  src, frameCount, frameWidth, frameHeight, duration, playing, reverse, loop,
  label, className, style, frameSequence,
}) {
  const [status, setStatus] = useState("loading");
  const [visible, setVisible] = useState(() => !document.hidden);
  const position = (frame) => frameCount > 1 ? (frame - 1) / (frameCount - 1) * 100 : 0;
  const animationName = frameSequence
    ? `exercise-sprite-sequence-${frameCount}-${frameSequence.join("-")}` : "exercise-sprite-frames";
  const sequenceKeyframes = frameSequence ? `@keyframes ${animationName} {
    ${frameSequence.map((frame, index) =>
      `${index / frameSequence.length * 100}% { background-position: ${position(frame)}% 0%; }`).join("\n")}
    100% { background-position: ${position(frameSequence.at(-1))}% 0%; }
  }` : null;

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.decoding = "async";
    image.onload = async () => {
      try {
        await image.decode();
        const valid = image.naturalWidth === frameWidth * frameCount &&
          image.naturalHeight === frameHeight;
        if (active) setStatus(valid ? "ready" : "error");
      } catch { if (active) setStatus("error"); }
    };
    image.onerror = () => { if (active) setStatus("error"); };
    image.src = src;
    return () => { active = false; image.onload = null; image.onerror = null; };
  }, [src, frameCount, frameWidth, frameHeight]);

  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);

  return (
    <div className={cn("exercise-animation", className)} role="img" aria-label={label}
      aria-busy={status === "loading"} data-status={status} data-multiple={frameCount > 1}
      style={{
        "--sprite-frames": frameCount,
        "--sprite-width": `${frameWidth}px`,
        "--sprite-ratio": `${frameWidth} / ${frameHeight}`,
        "--sprite-aspect": frameWidth / frameHeight,
        "--sprite-duration": `${duration}ms`,
        "--sprite-animation-name": animationName,
        "--sprite-timing": frameSequence ? "steps(1, end)" : `steps(${frameCount}, jump-none)`,
        "--sprite-initial-position": `${position(frameSequence?.[0] || 1)}%`,
        "--sprite-direction": reverse ? "alternate" : "normal",
        "--sprite-iterations": loop ? "infinite" : 1,
        "--sprite-play-state": playing && visible ? "running" : "paused",
        backgroundImage: status === "ready" ? `url(${JSON.stringify(src)})` : "none",
        ...style,
      }}>
      {sequenceKeyframes && <style>{sequenceKeyframes}</style>}
      {status === "loading" && <span className="exercise-animation__status">Loading illustration…</span>}
      {status === "error" && <span className="exercise-animation__status">
        <ImageOff aria-hidden="true" />Illustration unavailable
      </span>}
    </div>
  );
}
