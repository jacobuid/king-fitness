import React from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
export const Dialog = Primitive.Root;
export const DialogTitle = ({ className, ...props }) => (
  <Primitive.Title className={cn("app-dialog__title pr-8", className)} {...props} />
);
export const DialogDescription = ({ className, ...props }) => (
  <Primitive.Description
    className={cn("app-dialog__description text-muted-foreground", className)}
    {...props}
  />
);
export const DialogContent = React.forwardRef(
  ({
    className, children, fullscreen = false, header, footer,
    onOpenAutoFocus, onCloseAutoFocus, ...props
  }, ref) => {
    const returnFocus = React.useRef(null);
    return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm" />
      <Primitive.Content
        ref={ref}
        onOpenAutoFocus={(event) => {
          returnFocus.current = document.activeElement;
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (!event.defaultPrevented && returnFocus.current?.isConnected) {
            event.preventDefault();
            returnFocus.current.focus();
          }
        }}
        className={cn(
          "app-dialog fixed z-50",
          fullscreen
            ? "app-dialog--fullscreen"
            : "app-dialog--centered w-[calc(100%-2rem)] max-w-lg",
          className,
        )}
        {...props}
      >
        {header && <div className="app-dialog__header">{header}</div>}
        <div className="app-dialog__body">{children}</div>
        {footer && <div className="app-dialog__footer">{footer}</div>}
        <Primitive.Close className="app-dialog__close">
          <X className="size-8" strokeWidth={4} strokeLinecap="square" aria-hidden="true" />
          <span className="sr-only">Close</span>
        </Primitive.Close>
      </Primitive.Content>
    </Primitive.Portal>
    );
  },
);
DialogContent.displayName = "DialogContent";
