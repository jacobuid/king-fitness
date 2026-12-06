import { useEffect, useLayoutEffect, useRef } from "react";

const revealWidth = 80;

function cleanup(current) {
  if (!current) return;
  clearTimeout(current.timer);
  cancelAnimationFrame(current.frame);
  window.removeEventListener("touchmove", current.touchMove);
}

export function useItemGestures({ id, revealed, onActivate, onReorder, disabled }) {
  const row = useRef(null);
  const gesture = useRef(null);
  const suppressUntil = useRef(0);

  function position(offset, dragging = false) {
    row.current?.style.setProperty("--swipe-delete-offset", `${offset}px`);
    row.current?.classList.toggle("swipe-delete-row--dragging", dragging);
  }

  useEffect(() => {
    if (!gesture.current) position(revealed ? -revealWidth : 0);
  }, [revealed]);

  useEffect(() => () => cleanup(gesture.current), []);

  useLayoutEffect(() => {
    const current = gesture.current;
    if (!current?.reordering || !row.current) return;
    row.current.style.setProperty("--reorder-offset",
      `${current.lastY - current.grip - row.current.getBoundingClientRect().top}px`);
    if (!row.current.hasPointerCapture(current.pointerId)) {
      row.current.setPointerCapture(current.pointerId);
    }
  });

  function finish(event, cancelled = false) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    cleanup(current);
    if (current.reordering) {
      row.current.classList.remove("swipe-delete-row--reordering");
      row.current.style.setProperty("--reorder-offset", "0px");
      position(0);
      onActivate(null);
    } else if (current.horizontal) {
      const open = cancelled ? current.origin < 0 : current.offset <= -revealWidth / 2;
      position(open ? -revealWidth : 0);
      onActivate(open ? id : null);
    }
    if (current.reordering || current.horizontal) suppressUntil.current = performance.now() + 300;
    if (row.current.hasPointerCapture(event.pointerId)) {
      row.current.releasePointerCapture(event.pointerId);
    }
  }

  function dragFrame(current) {
    if (gesture.current !== current || !current.reordering) return;
    const element = row.current;
    const scroller = element.closest(".app-dialog__body");
    if (scroller) {
      const bounds = scroller.getBoundingClientRect();
      if (current.lastY < bounds.top + 48) scroller.scrollTop -= 10;
      else if (current.lastY > bounds.bottom - 48) scroller.scrollTop += 10;
    }
    const bounds = element.getBoundingClientRect();
    const desiredTop = current.lastY - current.grip;
    element.style.setProperty("--reorder-offset", `${desiredTop - bounds.top}px`);
    const center = desiredTop + bounds.height / 2;
    const ownCenter = bounds.top + bounds.height / 2;
    const rows = [...element.parentElement.querySelectorAll(":scope > [data-exercise-id]")];
    const crossed = rows.filter((candidate) => {
      if (candidate === element) return false;
      const box = candidate.getBoundingClientRect();
      const midpoint = box.top + box.height / 2;
      return center > ownCenter ? midpoint > ownCenter && midpoint <= center
        : midpoint < ownCenter && midpoint >= center;
    });
    const target = center > ownCenter ? crossed.at(-1) : crossed[0];
    if (target && performance.now() - current.lastSwap > 120) {
      current.lastSwap = performance.now();
      onReorder(target.dataset.exerciseId);
    }
    current.frame = requestAnimationFrame(() => dragFrame(current));
  }

  return {
    row,
    handlers: {
      onPointerDown(event) {
        if (disabled || !event.isPrimary || event.button !== 0 ||
          event.target.closest("button,input,select,textarea,[role='switch'],label")) return;
        suppressUntil.current = 0;
        const bounds = row.current.getBoundingClientRect();
        const current = {
          pointerId: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY,
          grip: event.clientY - bounds.top, origin: revealed ? -revealWidth : 0,
          offset: revealed ? -revealWidth : 0, horizontal: false, vertical: false,
          reordering: false, lastSwap: 0,
        };
        current.touchMove = (touchEvent) => {
          if (current.horizontal || current.reordering) touchEvent.preventDefault();
        };
        window.addEventListener("touchmove", current.touchMove, { passive: false });
        gesture.current = current;
        if (onReorder) current.timer = setTimeout(() => {
          if (gesture.current !== current || current.horizontal || current.vertical) return;
          current.reordering = true;
          onActivate(null);
          position(0, true);
          row.current.classList.add("swipe-delete-row--reordering");
          row.current.setPointerCapture(current.pointerId);
          current.frame = requestAnimationFrame(() => dragFrame(current));
        }, 1000);
        row.current.setPointerCapture(event.pointerId);
      },
      onPointerMove(event) {
        const current = gesture.current;
        if (!current || current.pointerId !== event.pointerId || current.vertical) return;
        current.lastY = event.clientY;
        if (current.reordering) { event.preventDefault(); return; }
        const dx = event.clientX - current.x;
        const dy = event.clientY - current.y;
        if (!current.horizontal) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
          clearTimeout(current.timer);
          if (Math.abs(dy) >= Math.abs(dx)) { current.vertical = true; return; }
          current.horizontal = true;
        }
        event.preventDefault();
        const distance = Math.min(0, current.origin + dx);
        current.offset = distance < -revealWidth
          ? -revealWidth - Math.min(32, (-distance - revealWidth) / 4) : distance;
        position(current.offset, true);
      },
      onPointerUp: (event) => finish(event),
      onPointerCancel: (event) => finish(event, true),
      onLostPointerCapture(event) {
        if (event.target === event.currentTarget && gesture.current) finish(event, true);
      },
      onContextMenu(event) {
        if (!event.target.closest("input,select,textarea")) event.preventDefault();
      },
      onClickCapture(event) {
        if (!event.target.closest(".swipe-delete-row__delete") &&
          performance.now() < suppressUntil.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
  };
}
