"use client";

import { useActionState, useId, useRef, useState } from "react";

import type { SaveResult } from "@/app/actions";
import { DatePicker } from "@/components/date-picker";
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
import {
  MAX_PROJECT_NAME_LENGTH,
  type ProjectInput,
} from "@/lib/project-input";

type FormProps = {
  /** Missing for a new project. */
  project?: ProjectInput;
  today: string;
  save: (input: ProjectInput) => Promise<SaveResult>;
};

/** The name and the dates of a project. */
export function ProjectDialog({
  open,
  onOpenChange,
  ...props
}: FormProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const changed = useRef(false);

  function handleOpenChange(open: boolean) {
    changed.current = false;
    onOpenChange(open);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        // A click next to the dialog or a swipe should not discard changes.
        if (!isCasualClose(reason) || !changed.current) {
          handleOpenChange(open);
        }
      }}
    >
      <DialogContent title={props.project ? "Edit project" : "New project"}>
        <ProjectForm
          {...props}
          onChanged={() => {
            changed.current = true;
          }}
          onClose={() => handleOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({
  project,
  today,
  save,
  onChanged,
  onClose,
}: FormProps & { onChanged: () => void; onClose: () => void }) {
  const errorId = useId();
  const [values, setValues] = useState<ProjectInput>(
    () => project ?? { name: "", startDate: null, endDate: null },
  );
  const [state, submit, pending] = useActionState(
    async (): Promise<SaveResult> => {
      const result = await save(values).catch((error): SaveResult => ({
        error: describeFailure(error),
      }));
      if (!result.error) {
        onClose();
      }
      return result;
    },
    {},
  );

  function change(next: Partial<ProjectInput>) {
    onChanged();
    setValues((values) => ({ ...values, ...next }));
  }

  const dates = [
    { label: "Start", key: "startDate" },
    { label: "End", key: "endDate" },
  ] as const;

  return (
    <form
      action={submit}
      onSubmit={(event) => pending && event.preventDefault()}
      className="space-y-4"
    >
      <Input
        aria-label="Name"
        aria-describedby={errorId}
        aria-invalid={state.error !== undefined || undefined}
        placeholder="Such as Move house"
        autoComplete="off"
        required
        maxLength={MAX_PROJECT_NAME_LENGTH}
        value={values.name}
        onChange={(event) => change({ name: event.currentTarget.value })}
      />
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {dates.map(({ label, key }) => (
          <div key={key} className="flex items-center gap-2 text-sm">
            <span aria-hidden="true" className="text-muted-foreground">
              {label}
            </span>
            <DatePicker
              label={label}
              value={values[key]}
              today={today}
              onChange={(date) => change({ [key]: date })}
            />
          </div>
        ))}
      </div>
      <p
        id={errorId}
        aria-live="polite"
        className="text-sm text-destructive empty:hidden"
      >
        {state.error}
      </p>
      <DialogActions>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={pending}>
          {project ? "Save" : "Create"}
        </Button>
      </DialogActions>
    </form>
  );
}
