import React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useItemGestures } from "@/hooks/use-item-gestures";

export function SwipeDeleteRow({
  id, name, activeId, onActivate, onDelete, onReorder, onMove, disabled, children,
  itemType = "exercise", deleteVerb = "Remove",
}) {
  const revealed = activeId === id;
  const { row, handlers } = useItemGestures({ id, revealed, onActivate, onReorder, disabled });
  return (
    <div ref={row} className="swipe-delete-row" tabIndex={disabled ? -1 : 0}
      data-exercise-id={id} role="group" aria-label={`${name} ${itemType} controls`}
      aria-describedby={`${id}-gesture-hint`}
      aria-keyshortcuts={onMove
        ? "Delete ArrowLeft ArrowRight Escape Control+ArrowUp Control+ArrowDown"
        : "Delete ArrowLeft ArrowRight Escape"}
      {...handlers}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || disabled) return;
        if (onMove && event.ctrlKey && ["ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          onMove?.(event.key === "ArrowUp" ? -1 : 1);
        } else if (["Delete", "ArrowRight", "ArrowLeft", "Escape"].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          onActivate(["Delete", "ArrowLeft"].includes(event.key) ? id : null);
        }
      }}>
      <span id={`${id}-gesture-hint`} className="sr-only">
        Drag left to reveal Delete. Press Delete or the left arrow key to reveal it with a keyboard.
        {onReorder && " Hold for one second, then drag vertically to reorder."}
        {onMove && " Use Control and the up or down arrow keys to reorder with a keyboard."}
      </span>
      <Button type="button" variant="ghost" className="swipe-delete-row__delete"
        tabIndex={revealed ? 0 : -1} aria-hidden={!revealed} disabled={!revealed || disabled}
        aria-label={`${deleteVerb} ${name}`} onClick={onDelete}>
        <Trash2 aria-hidden="true" /><span>Delete</span>
      </Button>
      <div className="swipe-delete-row__surface">{children}</div>
    </div>
  );
}
