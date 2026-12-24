import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-20 w-full rounded-md border border-input bg-card px-3 py-2 text-[1rem] transition-colors placeholder:text-muted-foreground hover:border-[color-mix(in_oklab,var(--input),var(--foreground)_25%)] focus-visible:border-ring focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:outline-destructive md:text-base",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
