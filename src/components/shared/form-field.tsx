"use client";

import { useId, type ComponentProps, type ReactNode } from "react";

import { Input } from "@/components/ui/input";

export function FormField({
  label,
  hint,
  action,
  ...props
}: ComponentProps<typeof Input> & {
  label: string;
  hint?: ReactNode;
  /** A button that lies on the end of the field. */
  action?: ReactNode;
}) {
  // Generated because Next.js keeps the previous page's form in the document.
  const id = useId();
  const hintId = useId();

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          aria-describedby={hint ? hintId : undefined}
          required
          {...props}
        />
        {action}
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
