import React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
export const buttonVariants = cva(
  [
    "app-button inline-flex items-center justify-center gap-3 whitespace-normal rounded-md",
    "font-medium transition-colors focus-visible:outline-none focus-visible:ring-2",
    "focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none",
    "disabled:opacity-50 [&_svg]:size-7 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default: "fitness-button fitness-button--primary",
        "primary-solid": "fitness-button fitness-button--primary-solid",
        outline: "fitness-button fitness-button--secondary",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        secondary: "fitness-button fitness-button--secondary",
        warning: "fitness-button fitness-button--warning",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-14 px-4 py-2.5",
        sm: "h-13 px-3 py-2",
        lg: "h-16 px-6 py-3",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);
export const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
