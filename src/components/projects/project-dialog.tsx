"use client";

import { useActionState, useId, useRef, useState } from "react";

import { ProjectIcon } from "@/components/projects/project-icon";
import { DatePicker } from "@/components/shared/date-picker";
import { IconPicker } from "@/components/shared/icon-picker";
import { Button } from "@/components/ui/button";
import {
  DetailLabel,
  detailRowClass,
  DetailValue,
} from "@/components/ui/detail-row";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { TitleInput } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { describeFailure } from "@/lib/failure";
import { findPageIcon } from "@/lib/pages/page-icons";
import {
  MAX_PROJECT_NAME_LENGTH,
  type ProjectInput,
} from "@/lib/projects/project-input";
import type { SaveResult } from "@/lib/save-result";

type FormProps = {
  /** Missing for a new project. */
  project?: ProjectInput;
  today: string;
  save: (input: ProjectInput) => Promise<SaveResult>;
};

/** The name, the icon and the dates of a project. */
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
      <DialogContent
        title={props.project ? "Edit project" : "New project"}
        titleQuiet
      >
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
    () => project ?? { name: "", icon: null, startDate: null, endDate: null },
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
      <TitleInput
        aria-label="Name"
        aria-describedby={errorId}
        aria-invalid={state.error !== undefined || undefined}
        placeholder="Such as Move house"
        maxLength={MAX_PROJECT_NAME_LENGTH}
        value={values.name}
        onChange={(event) => change({ name: event.currentTarget.value })}
      />
      {/* The icons of the rows are below the start of the name. */}
      <div role="group" aria-label="Details" className="-mx-2.5">
        <IconRow icon={values.icon} onChange={(icon) => change({ icon })} />
        {dates.map(({ label, key }) => (
          <DatePicker
            key={key}
            label={label}
            value={values[key]}
            today={today}
            onChange={(date) => change({ [key]: date })}
          />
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

function IconRow({
  icon,
  onChange,
}: {
  icon: string | null;
  onChange: (icon: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = findPageIcon(icon)?.name;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        aria-label={`Icon: ${name ?? "None"}`}
        className={detailRowClass}
      >
        <DetailLabel icon={<ProjectIcon icon={icon} />}>Icon</DetailLabel>
        <DetailValue isSet={name !== undefined}>{name ?? "None"}</DetailValue>
      </PopoverTrigger>
      <PopoverContent label="Choose an icon">
        <IconPicker
          current={icon}
          onSelect={(icon) => {
            setOpen(false);
            onChange(icon);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
