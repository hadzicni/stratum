"use client";

import { useActionState, useId } from "react";

import type { SaveResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_LIST_NAME_LENGTH } from "@/lib/task-input";

type ListNameFormProps = {
  name?: string;
  submitLabel: string;
  /** Closes the form itself once the name is saved. */
  save: (name: string) => Promise<SaveResult>;
  onClose: () => void;
};

// Keeps the entered name, because React resets the form after submitting.
type FormState = SaveResult & { name?: string };

export function ListNameForm({
  name,
  submitLabel,
  save,
  onClose,
}: ListNameFormProps) {
  const errorId = useId();
  const [state, submit, pending] = useActionState(
    async (_: FormState, formData: FormData): Promise<FormState> => {
      const name = String(formData.get("name"));
      return { ...(await save(name)), name };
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
      <div className="flex flex-wrap gap-1.5">
        <Input
          className="h-9 min-w-40 flex-1"
          name="name"
          aria-label="List name"
          aria-describedby={errorId}
          aria-invalid={state.error !== undefined || undefined}
          autoComplete="off"
          autoFocus
          required
          maxLength={MAX_LIST_NAME_LENGTH}
          defaultValue={state.name}
        />
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onClose} disabled={pending}>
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
