import React from "react";
import { cn } from "@/lib/utils";
export const Card = ({ className, ...props }) => (
  <div
    className={cn(
      "rounded-xl border bg-card text-card-foreground shadow-sm",
      className,
    )}
    {...props}
  />
);
export const CardHeader = ({ className, ...props }) => (
  <div className={cn("flex flex-col gap-2 p-6", className)} {...props} />
);
export const CardTitle = ({ className, ...props }) => (
  <h2
    className={cn("text-xl font-semibold tracking-tight", className)}
    {...props}
  />
);
export const CardDescription = ({ className, ...props }) => (
  <p
    className={cn("text-sm leading-relaxed text-muted-foreground", className)}
    {...props}
  />
);
export const CardContent = ({ className, ...props }) => (
  <div className={cn("p-6 pt-0", className)} {...props} />
);
