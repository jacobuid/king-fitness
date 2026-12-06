import React from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";

export function OptionsDrawer() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" className="bottom-nav__item" aria-label="More">
          <Ellipsis aria-hidden="true" /><span>More</span>
        </Button>
      </SheetTrigger>
      <SheetContent closeLabel="Close options">
        <SheetTitle className="app-dialog__title">Options</SheetTitle>
        <SheetDescription className="sr-only">Additional site options.</SheetDescription>
      </SheetContent>
    </Sheet>
  );
}
