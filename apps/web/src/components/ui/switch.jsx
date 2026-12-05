import React from "react";
import * as Primitive from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export const Switch = React.forwardRef(({ className, ...props }, ref) => (
  <Primitive.Root
    ref={ref}
    className={cn(
      "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2",
      "border-input bg-muted transition-colors data-[state=checked]:border-primary",
      "data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2",
      "focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    <Primitive.Thumb className={cn(
      "pointer-events-none block size-4 translate-x-0.5 rounded-full bg-foreground shadow-sm",
      "transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-white",
    )} />
  </Primitive.Root>
));
Switch.displayName = "Switch";
