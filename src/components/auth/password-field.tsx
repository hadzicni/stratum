"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";

import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";

/** A password, with a button that shows what was typed. */
export function PasswordField({
  generated,
  ...props
}: Omit<ComponentProps<typeof FormField>, "type" | "action"> & {
  /** What was filled in for the user, who sees each new one at once. */
  generated?: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);
  const [seen, setSeen] = useState(generated);
  if (seen !== generated) {
    setSeen(generated);
    setShown(generated !== undefined);
  }

  useEffect(() => {
    const hide = () => setShown(false);
    // Browsers only offer to save a password that is hidden when it is sent.
    const { form } = button.current!;
    form?.addEventListener("submit", hide);
    return () => {
      form?.removeEventListener("submit", hide);
      // Next.js keeps hidden pages, and it should not be shown when coming back.
      hide();
    };
  }, []);

  return (
    <FormField
      {...props}
      type={shown ? "text" : "password"}
      data-password=""
      // While it is shown, some browsers would send it away to check the spelling.
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
      // Edge has a button of its own.
      className="pr-11 [&::-ms-reveal]:hidden"
      action={
        <Button
          ref={button}
          variant="ghost"
          size="icon-sm"
          aria-label={shown ? "Hide password" : "Show password"}
          title={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-1 my-auto text-muted-foreground"
          // Keeps the cursor in the field.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      }
    />
  );
}
