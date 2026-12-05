import React from "react";
import * as Primitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = Primitive.Root;
export const SheetTrigger = Primitive.Trigger;
export const SheetTitle = Primitive.Title;
export const SheetDescription = Primitive.Description;

export const SheetContent = React.forwardRef(({ className, children, ...props }, ref) => (
  <Primitive.Portal>
    <Primitive.Overlay className="app-sheet__overlay" />
    <Primitive.Content ref={ref} className={cn("app-sheet", className)} {...props}>
      {children}
      <Primitive.Close className="app-sheet__close" aria-label="Close settings">
        <X aria-hidden="true" strokeWidth={4} />
      </Primitive.Close>
    </Primitive.Content>
  </Primitive.Portal>
));
SheetContent.displayName = "SheetContent";
