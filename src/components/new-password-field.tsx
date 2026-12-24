"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "lucide-react";

import { FormField } from "@/components/form-field";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { cn } from "@/lib/utils";

const PIECES = Array.from({ length: MIN_PASSWORD_LENGTH }, (_, index) => index);

/**
 * A password that is chosen. Each character fills a piece of the strip below it, and the
 * pieces become one once it is long enough.
 */
export function NewPasswordField({
  label,
  name,
}: {
  label: string;
  name: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [{ length, before }, setTyped] = useState({ length: 0, before: 0 });
  const enough = length >= MIN_PASSWORD_LENGTH;

  function measure() {
    const { length } = field.current!.value;
    setTyped((typed) => ({ length, before: typed.length }));
  }

  useEffect(() => {
    // Something may have been typed before this was ready.
    measure();
    // The form clears its passwords when Next.js hides the page.
    return () => setTyped({ length: 0, before: 0 });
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
            className={cn(
              "mt-2.5 mb-2 flex h-1.5 overflow-hidden rounded-full transition-[gap] duration-travel ease-settle",
              enough ? "gap-0" : "gap-1",
            )}
          >
            {PIECES.map((index) => (
              <span key={index} className="flex-1 bg-secondary">
                <span
                  className={cn(
                    "block h-full origin-left bg-primary transition-[scale] duration-calm ease-settle",
                    index >= length && "scale-x-0",
                  )}
                  // One after another when a whole password was pasted.
                  style={{
                    transitionDelay: `${Math.max(0, index - before) * 20}ms`,
                  }}
                />
              </span>
            ))}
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
