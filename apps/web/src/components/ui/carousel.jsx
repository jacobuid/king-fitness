import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function closestItem(viewport) {
  const center = viewport.scrollLeft + viewport.clientWidth / 2;
  const items = [...viewport.children];
  return items.reduce((nearest, item, index) => {
    const distance = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
    return distance < nearest.distance ? { index, distance } : nearest;
  }, { index: 0, distance: Infinity }).index;
}

// items use stable string IDs; renderItem supplies the card content.
export function Carousel({
  items, value, onValueChange, renderItem, label = "Carousel",
  previousLabel = "Previous item", nextLabel = "Next item",
  itemWidth = "clamp(132px, 34vw, 200px)", fadeEdges = false, showArrows = false, className,
}) {
  const viewport = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const selected = Math.max(0, items.findIndex((option) => option.id === value));

  useEffect(() => {
    const element = viewport.current;
    const item = element?.children[selected];
    if (!item) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function center(behavior) {
      const left = item.offsetLeft + item.offsetWidth / 2 - element.clientWidth / 2;
      if (Math.abs(element.scrollLeft - left) > 1) element.scrollTo({ left, behavior });
    }
    center(reduced ? "instant" : "smooth");
    const observer = new ResizeObserver(() => center("instant"));
    observer.observe(element);
    return () => observer.disconnect();
  }, [selected, items, itemWidth]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    let frame;
    function paint() {
      frame = undefined;
      const center = element.scrollLeft + element.clientWidth / 2;
      for (const item of element.children) {
        const distance = Math.abs(item.offsetLeft + item.offsetWidth / 2 - center);
        const proximity = Math.max(0, 1 - distance / item.offsetWidth);
        item.style.setProperty("--carousel-item-proximity", proximity.toFixed(4));
      }
    }
    function schedule() {
      if (frame === undefined) frame = requestAnimationFrame(paint);
    }
    paint();
    element.addEventListener("scroll", schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer.disconnect();
      element.removeEventListener("scroll", schedule);
    };
  }, [items, itemWidth]);

  useEffect(() => {
    const element = viewport.current;
    if (!element || !items.length) return;
    let timer;
    let touching = false;
    function settle() {
      clearTimeout(timer);
      if (!drag.current && !touching) onValueChange(items[closestItem(element)].id);
    }
    function scrolling() {
      clearTimeout(timer);
      timer = setTimeout(settle, 150);
    }
    function touchStart() { touching = true; }
    function touchFinish() { touching = false; scrolling(); }
    element.addEventListener("scroll", scrolling, { passive: true });
    element.addEventListener("scrollend", settle);
    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchend", touchFinish, { passive: true });
    element.addEventListener("touchcancel", touchFinish, { passive: true });
    return () => {
      clearTimeout(timer);
      element.removeEventListener("scroll", scrolling);
      element.removeEventListener("scrollend", settle);
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchend", touchFinish);
      element.removeEventListener("touchcancel", touchFinish);
    };
  }, [items, onValueChange]);

  function finishDrag(event) {
    if (!drag.current || drag.current.id !== event.pointerId) return;
    const moved = drag.current.moved;
    drag.current = null;
    delete viewport.current.dataset.dragging;
    if (viewport.current.hasPointerCapture(event.pointerId)) {
      viewport.current.releasePointerCapture(event.pointerId);
    }
    if (moved) {
      const index = closestItem(viewport.current);
      onValueChange(items[index].id);
      const item = viewport.current.children[index];
      viewport.current.scrollTo({
        left: item.offsetLeft + item.offsetWidth / 2 - viewport.current.clientWidth / 2,
        behavior: "smooth",
      });
    }
  }


  if (!items.length) return null;
  return (
    <div className={cn("carousel", showArrows && "carousel--with-arrows", className)}
      role="group" aria-roledescription="carousel"
      aria-label={label} style={{ "--carousel-item-width": itemWidth }}>
      {showArrows && <Button type="button" variant="ghost" size="icon" className="carousel__arrow"
        aria-label={previousLabel} disabled={selected === 0}
        onClick={() => onValueChange(items[selected - 1].id)}>
        <ChevronLeft aria-hidden="true" />
      </Button>}
      <div
        ref={viewport}
        className={cn("carousel__viewport", fadeEdges && "carousel__viewport--fade")}
        tabIndex={0}
        aria-label="Drag or use arrow keys to browse"
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          let index;
          if (event.key === "ArrowRight") index = Math.min(items.length - 1, selected + 1);
          else if (event.key === "ArrowLeft") index = Math.max(0, selected - 1);
          else if (event.key === "Home") index = 0;
          else if (event.key === "End") index = items.length - 1;
          else return;
          event.preventDefault();
          onValueChange(items[index].id);
        }}
        onPointerDown={(event) => {
          suppressClick.current = false;
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          drag.current = {
            id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft, moved: false,
          };
        }}
        onPointerMove={(event) => {
          const current = drag.current;
          if (!current || current.id !== event.pointerId) return;
          const distance = current.x - event.clientX;
          if (Math.abs(distance) > 6 && !current.moved) {
            current.moved = true;
            suppressClick.current = true;
            event.currentTarget.dataset.dragging = "true";
            event.currentTarget.setPointerCapture(event.pointerId);
          }
          if (current.moved) {
            event.preventDefault();
            event.currentTarget.scrollLeft = current.left + distance;
          }
        }}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onLostPointerCapture={finishDrag}
        onClickCapture={(event) => {
          if (suppressClick.current) {
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        {items.map((item, index) => (
          <div key={item.id}
            className={cn("carousel__item", selected === index && "carousel__item--selected")}>
            {renderItem(item, { selected: selected === index })}
          </div>
        ))}
      </div>
      {showArrows && <Button type="button" variant="ghost" size="icon" className="carousel__arrow"
        aria-label={nextLabel} disabled={selected === items.length - 1}
        onClick={() => onValueChange(items[selected + 1].id)}>
        <ChevronRight aria-hidden="true" />
      </Button>}
    </div>
  );
}
