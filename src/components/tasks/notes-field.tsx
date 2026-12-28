"use client";

import { lazy, Suspense, useRef, useState, type FocusEvent } from "react";

import { TaskNotes } from "@/components/tasks/task-notes";
import { Textarea } from "@/components/ui/textarea";
import { getNotesText, toNotes, type Notes } from "@/lib/tasks/notes";

// Only a task that is open needs the editor.
const NotesEditor = lazy(() => import("@/components/tasks/notes-editor"));

type NotesFieldProps = {
  notes: Notes | null;
  onChange: (notes: Notes | null) => void;
};

const fieldClass = "pr-5 pb-2 pl-(--start) min-h-20 outline-none";

/** The notes of a task. Until the editor has loaded, they can be read, or begun as a text. */
export function NotesField(props: NotesFieldProps) {
  const { notes, onChange } = props;
  const [wasEmpty] = useState(notes === null);
  const hasFocus = useRef(false);
  const focusProps = {
    onFocus: () => {
      hasFocus.current = true;
    },
    onBlur: ({ currentTarget }: FocusEvent) => {
      // It also loses the focus when the editor takes its place.
      hasFocus.current = !currentTarget.isConnected;
    },
  };

  return (
    <Suspense
      fallback={
        wasEmpty ? (
          <Textarea
            className="resize-none rounded-none border-0 bg-transparent pt-0 pr-5 pl-(--start) focus-visible:outline-none"
            aria-label="Notes"
            placeholder="Notes"
            value={getNotesText(notes)}
            onChange={({ currentTarget: { value } }) =>
              onChange(value ? toNotes(value) : null)
            }
            {...focusProps}
          />
        ) : (
          <div
            role="textbox"
            aria-label="Notes"
            aria-readonly="true"
            tabIndex={0}
            className={fieldClass}
            {...focusProps}
          >
            {notes && <TaskNotes notes={notes} />}
          </div>
        )
      }
    >
      <NotesEditor
        {...props}
        className={fieldClass}
        takesFocus={() => hasFocus.current}
      />
    </Suspense>
  );
}
