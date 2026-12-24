"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";

import { FormField } from "@/components/form-field";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { cn } from "@/lib/utils";

/** A password that is chosen. The line below it fills until it is long enough. */
export function NewPasswordField({
  label,
  name,
}: {
  label: string;
  name: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [length, setLength] = useState(0);
  const enough = length >= MIN_PASSWORD_LENGTH;

  const measure = () => setLength(field.current!.value.length);

  useEffect(() => {
    // Something may have been typed before this was ready.
    measure();
    // The form clears its passwords when Next.js hides the page.
    return () => setLength(0);
  }, []);

  return (
    <FormField
      ref={field}
      label={label}
      name={name}
      type="password"
      autoComplete="new-password"
      minLength={MIN_PASSWORD_LENGTH}
      onChange={measure}
      hint={
        <>
          <span
            aria-hidden="true"
            className="mt-2.5 mb-2 block h-1 overflow-hidden rounded-full bg-secondary"
          >
            <span
              className="block h-full rounded-full bg-primary transition-[translate] duration-calm ease-settle"
              style={{
                translate: `${(Math.min(length / MIN_PASSWORD_LENGTH, 1) - 1) * 100}%`,
              }}
            />
          </span>
          <span
            className={cn(
              "flex items-center gap-2 transition-colors duration-calm",
              enough && "text-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-calm",
                enough
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input",
              )}
            >
              <CheckIcon
                className={cn(
                  "size-3 stroke-[3] transition-[scale] duration-calm ease-settle",
                  !enough && "scale-0",
                )}
              />
            </span>
            At least {MIN_PASSWORD_LENGTH} characters
          </span>
          <span role="status" className="sr-only">
            {enough && "Long enough"}
          </span>
        </>
      }
    />
  );
}
