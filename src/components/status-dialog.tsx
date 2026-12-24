"use client";

import {
  useId,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type FormEvent,
} from "react";

import type { SaveResult } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { describeFailure } from "@/lib/failure";
import { MAX_STATUS_TITLE_LENGTH } from "@/lib/task-input";

/** Asks for the name of a column of the board, a new one or one that is there. */
export function StatusDialog({
  open,
  onOpenChange,
  name = "",
  save,
  finalFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Missing for a new status. */
  name?: string;
  save: (name: string) => Promise<SaveResult>;
} & Pick<ComponentProps<typeof DialogContent>, "finalFocus">) {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [pending, startSave] = useTransition();

  function handleOpenChange(open: boolean) {
    setError(undefined);
    onOpenChange(open);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = input.current!.value;
    startSave(async () => {
      try {
        const result = await save(name);
        if (result.error) {
          setError(result.error);
        } else {
          handleOpenChange(false);
        }
      } catch (error) {
        setError(describeFailure(error));
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        // A click next to the dialog or a swipe should not discard what was typed.
        if (isCasualClose(reason) && input.current?.value !== name) {
          input.current?.focus();
        } else {
          handleOpenChange(open);
        }
      }}
    >
      <DialogContent
        title={name ? "Rename status" : "New status"}
        finalFocus={finalFocus}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            ref={input}
            aria-label="Name"
            aria-describedby={errorId}
            aria-invalid={error !== undefined || undefined}
            placeholder="Such as Waiting or Review"
            autoComplete="off"
            required
            maxLength={MAX_STATUS_TITLE_LENGTH}
            defaultValue={name}
            onFocus={(event) => event.currentTarget.select()}
          />
          <p
            id={errorId}
            aria-live="polite"
            className="text-sm text-destructive empty:hidden"
          >
            {error}
          </p>
          <DialogActions>
            <DialogClose render={<Button variant="ghost" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {name ? "Rename" : "Create"}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
