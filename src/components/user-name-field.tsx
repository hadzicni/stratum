"use client";

import { useEffect, useRef, useState } from "react";

import { renameUserAction } from "@/app/account-actions";
import { useAutosave } from "@/lib/use-autosave";
import { getInitial, MAX_USER_NAME_LENGTH } from "@/lib/user-name";

/** The name of the user, large as a title and next to its first letter. It saves itself. */
export function UserNameField({
  name,
  email,
}: {
  name: string;
  email: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [initial, setInitial] = useState(getInitial(name));
  const { autosave, status } = useAutosave<string>(async (value) => {
    await renameUserAction(value);
    return "saved";
  });

  function reset() {
    if (field.current) {
      field.current.value = name;
    }
    setInitial(getInitial(name));
  }

  useEffect(() => {
    // It may have been changed in another tab.
    if (autosave.clean && field.current !== document.activeElement) {
      field.current!.value = name;
      setInitial(getInitial(name));
    }
  }, [autosave, name]);

  return (
    <div className="flex min-w-0 flex-1 basis-64 items-center gap-4 sm:gap-5">
      <span
        aria-hidden="true"
        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-foreground text-2xl font-semibold text-background sm:size-18 sm:text-3xl"
      >
        <span
          key={initial}
          className="animate-in duration-calm ease-settle fade-in slide-in-from-bottom-2"
        >
          {initial}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <textarea
          ref={field}
          aria-label="Name"
          autoComplete="name"
          rows={1}
          maxLength={MAX_USER_NAME_LENGTH}
          defaultValue={name}
          className="-mx-2 block field-sizing-content w-[calc(100%+1rem)] resize-none [scrollbar-width:none] rounded-lg bg-transparent px-2 text-title font-bold wrap-anywhere transition-colors outline-none hover:bg-muted focus:bg-muted"
          onChange={({ currentTarget: { value } }) => {
            if (getInitial(value)) {
              setInitial(getInitial(value));
              autosave.push(value);
            } else {
              // What was left while deleting is no name.
              autosave.resolve(false);
            }
          }}
          onBlur={({ currentTarget }) => {
            autosave.flush();
            // No one is without a name.
            if (!getInitial(currentTarget.value)) {
              reset();
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              // A name has one line.
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        <p className="mt-1 wrap-anywhere text-muted-foreground">{email}</p>
        <p role="alert" className="mt-1 text-sm text-destructive empty:hidden">
          {status === "error" && "The name is not saved yet. Trying again…"}
        </p>
      </div>
    </div>
  );
}
