"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, DicesIcon } from "lucide-react";

import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { generatePassword } from "@/lib/auth/generate-password";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { cn } from "@/lib/utils";

/** A password that is chosen. The line below it fills until it is long enough. */
export function NewPasswordField({
  label,
  name,
  canGenerate,
}: {
  label: string;
  name: string;
  /** Offers a random one, for someone else who gets to know it from the user. */
  canGenerate?: boolean;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [length, setLength] = useState(0);
  const [generated, setGenerated] = useState<string>();
  const [copied, setCopied] = useState(false);
  const enough = length >= MIN_PASSWORD_LENGTH;

  const measure = () => {
    setLength(field.current!.value.length);
    setCopied(false);
  };

  function generate() {
    const password = generatePassword();
    field.current!.value = password;
    setGenerated(password);
    measure();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(field.current!.value);
      setCopied(true);
    } catch {
      // Browsers only allow it over HTTPS. Selected, it is one key away.
      field.current!.select();
    }
  }

  useEffect(() => {
    // Something may have been typed before this was ready.
    measure();
    // The form clears its passwords when Next.js hides the page.
    return () => setLength(0);
  }, []);

  return (
    <div>
      <PasswordField
        ref={field}
        label={label}
        name={name}
        generated={generated}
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
      {canGenerate && (
        <div className="mt-2 -ml-2.5 flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" onClick={generate}>
            <DicesIcon />
            Generate password
          </Button>
          {generated && (
            <Button variant="ghost" size="sm" onClick={copy}>
              {copied ? <CheckIcon /> : <CopyIcon />}
              <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
