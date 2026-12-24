"use client";

import { useActionState, useId } from "react";

import type { SaveResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { describeFailure } from "@/lib/failure";
import { MAX_LIST_NAME_LENGTH } from "@/lib/task-input";

type ListNameFormProps = {
  name: string;
  /** Closes the form itself once the name is saved. */
  save: (name: string) => Promise<SaveResult>;
  onClose: () => void;
};

// Keeps the entered name, because React resets the form after submitting.
type FormState = SaveResult & { name?: string };

/** Renames a list in the place of its title, which it looks like. */
export function ListNameForm({ name, save, onClose }: ListNameFormProps) {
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
      <div className="flex items-center gap-1">
        {/* Only a line below it, so that the title stays in its place. */}
        <input
          name="name"
          aria-label="List name"
          aria-describedby={errorId}
          aria-invalid={state.error !== undefined || undefined}
          autoComplete="off"
          autoFocus
          required
          maxLength={MAX_LIST_NAME_LENGTH}
          defaultValue={state.name}
          className="ml-1 h-8 min-w-0 flex-1 bg-transparent text-lg font-semibold tracking-tight shadow-[0_2px_var(--input)] outline-none focus:shadow-[0_2px_var(--ring)]"
        />
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button variant="ghost" size="sm" onClick={onClose} disabled={pending}>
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
