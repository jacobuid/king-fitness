import React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef(({ className, children, ...props }, ref) => (
  <select ref={ref} className={cn(
    "h-12 w-full min-w-0 rounded-none border-2 border-input bg-background px-3 text-base",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
    "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:cursor-not-allowed disabled:opacity-50",
    className,
  )} {...props}>{children}</select>
));
Select.displayName = "Select";
