import React from "react";
import { cn } from "@/lib/utils";
// Pass a Lucide component as icon, e.g. <Input icon={UserRound} />.
export const Input = React.forwardRef(({
  className, containerClassName, icon: Icon, type, ...props
}, ref) => (
  <span className={cn("input-control", containerClassName)}>
    {Icon && <Icon className="input-control__icon" aria-hidden="true" />}
    <input
      type={type}
      className={cn(
        "flex h-12 w-full min-w-0 rounded-none border-2 border-input bg-background",
        "px-3 py-2 text-base shadow-none placeholder:text-muted-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:cursor-not-allowed disabled:opacity-50",
        Icon && "pl-12",
        className,
      )}
      ref={ref}
      {...props}
    />
  </span>
));
Input.displayName = "Input";
