"use client";

import { useActionState, useId } from "react";

import type { SaveResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeFailure } from "@/lib/failure";
import { MAX_LIST_NAME_LENGTH } from "@/lib/task-input";
import { cn } from "@/lib/utils";

type ListNameFormProps = {
  /** Where the name is the title of the view, which it then looks like. */
  asTitle?: boolean;
  name?: string;
  submitLabel: string;
  /** Closes the form itself once the name is saved. */
  save: (name: string) => Promise<SaveResult>;
  onClose: () => void;
};

// Keeps the entered name, because React resets the form after submitting.
type FormState = SaveResult & { name?: string };

export function ListNameForm({
  asTitle,
  name,
  submitLabel,
  save,
  onClose,
}: ListNameFormProps) {
  const errorId = useId();
  const [state, submit, pending] = useActionState(
    async (_: FormState, formData: FormData): Promise<FormState> => {
      const name = String(formData.get("name"));
      try {
        return { ...(await save(name)), name };
      } catch (error) {
        return { error: describeFailure(error), name };
      }
    },
    { name },
  );

  const field = {
    name: "name",
    "aria-label": "List name",
    "aria-describedby": errorId,
    "aria-invalid": state.error !== undefined || undefined,
    autoComplete: "off",
    autoFocus: true,
    required: true,
    maxLength: MAX_LIST_NAME_LENGTH,
    defaultValue: state.name,
  };

  return (
    <form
      action={submit}
      className="w-full space-y-1.5"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose();
        }
      }}
    >
      <div
        className={cn(
          "flex flex-wrap gap-1.5",
          asTitle && "flex-nowrap items-center gap-1",
        )}
      >
        {asTitle ? (
          // Only a line below it, so that the title stays in its place.
          <input
            {...field}
            className="ml-1 h-8 min-w-0 flex-1 bg-transparent text-lg font-semibold tracking-tight shadow-[0_2px_var(--input)] outline-none focus:shadow-[0_2px_var(--ring)]"
          />
        ) : (
          <Input {...field} className="h-9 min-w-40 flex-1" />
        )}
        <Button
          type="submit"
          size={asTitle ? "sm" : undefined}
          disabled={pending}
        >
          {submitLabel}
        </Button>
        <Button
          variant="ghost"
          size={asTitle ? "sm" : undefined}
          onClick={onClose}
          disabled={pending}
        >
          Cancel
        </Button>
      </div>
      <p
        id={errorId}
        aria-live="polite"
        className="text-sm text-destructive empty:hidden"
      >
        {state.error}
      </p>
    </form>
  );
}
