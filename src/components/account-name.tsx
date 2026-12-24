"use client";

import { useEffect, useRef, useState } from "react";

import { renameUserAction } from "@/app/account-actions";
import { Input } from "@/components/ui/input";
import { useAutosave } from "@/lib/use-autosave";
import { getInitial, MAX_USER_NAME_LENGTH } from "@/lib/user-name";

/** The name of the user next to its first letter. It saves itself. */
export function AccountName({ name, email }: { name: string; email: string }) {
  const field = useRef<HTMLInputElement>(null);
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
    <div className="flex max-w-sm items-center gap-4">
      <span
        aria-hidden="true"
        className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full bg-foreground text-xl font-semibold text-background"
      >
        <span
          key={initial}
          className="animate-in duration-calm ease-settle fade-in slide-in-from-bottom-2"
        >
          {initial}
        </span>
      </span>
      <div className="min-w-0 flex-1">
        <Input
          ref={field}
          aria-label="Name"
          autoComplete="name"
          maxLength={MAX_USER_NAME_LENGTH}
          defaultValue={name}
          className="-ml-2 h-8 w-[calc(100%+0.5rem)] border-transparent bg-transparent px-2 font-semibold not-focus:hover:border-input"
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
              event.currentTarget.blur();
            }
          }}
        />
        <p className="wrap-anywhere text-muted-foreground">{email}</p>
        <p role="alert" className="mt-1 text-sm text-destructive empty:hidden">
          {status === "error" && "The name is not saved yet. Trying again…"}
        </p>
      </div>
    </div>
  );
}
