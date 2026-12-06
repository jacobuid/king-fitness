import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import * as Primitive from "@radix-ui/react-toast";
import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fieldLabel, validationMessage } from "@/lib/form-validation";

const ToastContext = createContext(null);

// Use variant: "success" for completed actions. Durations are in milliseconds.
// autoClose: false keeps a toast until dismissed.
export function ToastProvider({ children, duration = 6000 }) {
  const [notifications, setNotifications] = useState([]);
  const exitTimers = useRef(new Map());
  const remove = useCallback((id) => {
    clearTimeout(exitTimers.current.get(id));
    exitTimers.current.delete(id);
    setNotifications((current) => current.filter((item) => item.id !== id));
  }, []);
  const dismiss = useCallback((id) => {
    if (exitTimers.current.has(id)) return;
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, open: false } : item));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    exitTimers.current.set(id, setTimeout(() => remove(id), reduced ? 0 : 600));
  }, [remove]);
  const notify = useCallback((options) => {
    const id = crypto.randomUUID();
    const notification = typeof options === "string" ? { message: options } : options;
    setNotifications((current) => [
      ...current.filter((item) => !notification.replace || item.replace !== notification.replace),
      { ...notification, id, open: true },
    ]);
    return id;
  }, []);
  const context = useMemo(() => ({ notify, dismiss }), [notify, dismiss]);

  useEffect(() => {
    const timers = exitTimers.current;
    return () => { for (const timer of timers.values()) clearTimeout(timer); };
  }, []);

  // Also cover native forms owned by the account SDK, without browser bubbles.
  useEffect(() => {
    let pending = false;
    function invalid(event) {
      event.preventDefault();
      if (pending) return;
      pending = true;
      queueMicrotask(() => { pending = false; });
      event.target.focus();
      notify({
        title: fieldLabel(event.target),
        message: validationMessage(event.target),
        replace: "form-validation",
      });
    }
    document.addEventListener("invalid", invalid, true);
    return () => document.removeEventListener("invalid", invalid, true);
  }, [notify]);

  return (
    <ToastContext.Provider value={context}>
      <Primitive.Provider duration={duration} swipeDirection="right">
        {children}
        {notifications.map((notification) => (
          <Primitive.Root
            key={notification.id}
            open={notification.open}
            type="foreground"
            duration={notification.autoClose === false ? Infinity : notification.duration ?? duration}
            onOpenChange={(open) => { if (!open) dismiss(notification.id); }}
            className={cn("app-toast",
              notification.variant === "success" && "app-toast--success", notification.className)}
            style={notification.style}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget && !notification.open) remove(notification.id);
            }}
          >
            {notification.variant === "success"
              ? <CircleCheck className="app-toast__icon" aria-hidden="true" />
              : <TriangleAlert className="app-toast__icon" aria-hidden="true" />}
            <div className="app-toast__content">
              {notification.title && <Primitive.Title className="app-toast__title">
                {notification.title}
              </Primitive.Title>}
              <Primitive.Description className="app-toast__message">
                {notification.message}
              </Primitive.Description>
            </div>
            <Primitive.Close className="app-toast__close" aria-label="Dismiss notification">
              <X aria-hidden="true" strokeWidth={3} />
            </Primitive.Close>
          </Primitive.Root>
        ))}
        <Primitive.Viewport className="app-toast__viewport" label="Notifications" aria-live="off" />
      </Primitive.Provider>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast requires ToastProvider");
  return context;
}
