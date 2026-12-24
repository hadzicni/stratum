"use client";

import { useId, useState } from "react";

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
  const [invalid, setInvalid] = useState(false);

  return (
    <form
      noValidate
      className="flex min-w-0 flex-1 flex-wrap items-center gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        const input = new FormData(event.currentTarget).get("href");
        const link = parseLink(String(input));
        if (link) {
          onSubmit(link);
        } else {
          setInvalid(true);
        }
      }}
    >
      <Input
        name="href"
        type="url"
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
      />
      <Button type="submit" size="sm">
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
    </form>
  );
}
