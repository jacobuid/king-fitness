import React from "react";
import * as Primitive from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
export const DropdownMenu = Primitive.Root;
export const DropdownMenuTrigger = Primitive.Trigger;
export const DropdownMenuRadioGroup = Primitive.RadioGroup;
export const DropdownMenuRadioItem = React.forwardRef(
  ({ className, children, ...props }, ref) => (
    <Primitive.RadioItem
      ref={ref}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-2",
        "text-sm outline-none focus:bg-accent data-[state=checked]:bg-accent [&_svg]:size-4",
        className,
      )}
      {...props}
    >
      {children}
    </Primitive.RadioItem>
  ),
);
DropdownMenuRadioItem.displayName = "DropdownMenuRadioItem";
export const DropdownMenuContent = React.forwardRef(
  ({ className, sideOffset = 8, variant = "default", ...props }, ref) => (
    <Primitive.Portal>
      <Primitive.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn(
          "z-50 min-w-56 rounded-md border bg-popover p-1 text-popover-foreground shadow-md",
          variant === "polygon" && "app-dialog app-menu",
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  ),
);
DropdownMenuContent.displayName = "DropdownMenuContent";
export const DropdownMenuItem = React.forwardRef(
  ({ className, ...props }, ref) => (
    <Primitive.Item
      ref={ref}
      className={cn(
        "relative flex cursor-default select-none items-center gap-2 rounded-sm px-2 py-2 text-sm outline-none focus:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  ),
);
DropdownMenuItem.displayName = "DropdownMenuItem";
export const DropdownMenuLabel = (props) => (
  <Primitive.Label className="px-2 py-2 text-sm font-medium" {...props} />
);
export const DropdownMenuSeparator = (props) => (
  <Primitive.Separator className="-mx-1 my-1 h-px bg-border" {...props} />
);
