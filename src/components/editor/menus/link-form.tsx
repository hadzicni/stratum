"use client";

import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseLink } from "@/lib/editor/links";

export function LinkForm({
  href,
  onSubmit,
}: {
  href: string;
  onSubmit: (href: string) => void;
}) {
  const errorId = useId();
  const field = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);

  function apply() {
    const link = parseLink(field.current!.value);
    if (link) {
      onSubmit(link);
    } else {
      setInvalid(true);
    }
  }

  return (
    // The notes of a task are in a form already, which cannot have another one inside.
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
      <Input
        ref={field}
        inputMode="url"
        className="h-8 min-w-0 flex-1 text-sm pointer-coarse:text-base"
        aria-label="Link address"
        placeholder="example.com"
        autoComplete="off"
        autoFocus
        defaultValue={href}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        onFocus={(event) => event.currentTarget.select()}
        onChange={() => setInvalid(false)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            apply();
          }
        }}
      />
      <Button size="sm" onClick={apply}>
        Apply
      </Button>
      {invalid && (
        <p
          id={errorId}
          role="alert"
          className="w-full px-1 pb-0.5 text-sm text-destructive"
        >
          Enter a web or email address.
        </p>
      )}
    </div>
  );
}
