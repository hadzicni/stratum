import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "cn";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-10 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-[1rem] transition-colors placeholder:text-muted-foreground hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_25%)] focus-visible:border-ring focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:outline-destructive md:text-base",
        className,
      )}
      {...props}
    />
  );
}

/** The name of what a dialog is about, as large as the title of a task. */
function TitleInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <Input
      autoComplete="off"
      required
      className={cn(
        "rounded-none border-0 bg-transparent px-0 text-xl font-semibold tracking-tight focus-visible:outline-none md:text-xl",
        className,
      )}
      {...props}
    />
  );
}

export { Input, TitleInput };
