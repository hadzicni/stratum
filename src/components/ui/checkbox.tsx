"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { cn } from "cn";
import { CheckIcon } from "lucide-react";

/** A disc grows in the circle: a little while something is being done, then all of it. */
function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-day/75 bg-card transition-colors before:absolute before:-inset-[1.5px] before:scale-0 before:rounded-full before:bg-day before:transition-[scale] before:duration-calm before:ease-settle after:absolute after:-inset-x-3 after:-inset-y-2 hover:border-day hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 not-data-checked:data-doing:before:scale-40 data-checked:border-day data-checked:text-primary-foreground data-checked:before:scale-100",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="relative grid place-content-center text-current [&>svg]:size-3.5 [&>svg]:stroke-[3]"
      >
        <CheckIcon />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
