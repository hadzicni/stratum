"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";

/** Turns something on or off that applies at once. */
function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative flex h-6 w-10 shrink-0 rounded-full bg-input p-0.5 transition-colors duration-calm after:absolute after:-inset-2 hover:bg-[color-mix(in_oklab,var(--input),var(--foreground)_15%)] disabled:cursor-not-allowed disabled:opacity-50 data-checked:bg-primary",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="size-5 rounded-full bg-white transition-[translate] duration-calm ease-settle data-checked:translate-x-4 dark:data-checked:bg-primary-foreground"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
