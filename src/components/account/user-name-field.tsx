"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";

import { renameUserAction } from "@/app/account-actions";
import { UserPicture } from "@/components/account/user-picture";
import { useAutosave } from "@/hooks/use-autosave";
import { getInitial, MAX_USER_NAME_LENGTH } from "@/lib/account/user-name";

/** The name of the user, large as a title and next to the picture. It saves itself. */
export function UserNameField({
  firstName,
  lastName,
  email,
  pictureId,
}: {
  firstName: string;
  lastName: string;
  email: string;
  pictureId: string | null;
}) {
  const first = useRef<HTMLTextAreaElement>(null);
  const last = useRef<HTMLTextAreaElement>(null);
  const [initial, setInitial] = useState(getInitial(firstName));
  const { autosave, status } = useAutosave<[first: string, last: string]>(
    async (name) => {
      await renameUserAction(...name);
      return "saved";
    },
  );

  function handleChange() {
    const name = [first.current!.value, last.current!.value] as const;
    if (name.every(getInitial)) {
      setInitial(getInitial(name[0]));
      autosave.push([...name]);
    } else {
      // What was left while deleting is no name.
      autosave.resolve(false);
    }
  }

  function handleLeave(field: HTMLTextAreaElement, saved: string) {
    // No one is without a name.
    if (!getInitial(field.value)) {
      field.value = saved;
      handleChange();
    }
    autosave.flush();
  }

  useEffect(() => {
    // It may have been changed in another tab.
    const fields = [first.current!, last.current!];
    if (
      autosave.clean &&
      !fields.some((field) => field === document.activeElement)
    ) {
      first.current!.value = firstName;
      last.current!.value = lastName;
      setInitial(getInitial(firstName));
    }
  }, [autosave, firstName, lastName]);

  return (
    <div className="flex min-w-0 flex-1 basis-64 items-center gap-4 sm:gap-5">
      <UserPicture pictureId={pictureId} initial={initial} />
      <div className="min-w-0 flex-1">
        <div className="-mx-1.5 flex flex-wrap">
          <NamePart
            ref={first}
            aria-label="First name"
            placeholder="First name"
            autoComplete="given-name"
            defaultValue={firstName}
            onChange={handleChange}
            onBlur={(event) => handleLeave(event.currentTarget, firstName)}
          />
          <NamePart
            ref={last}
            aria-label="Last name"
            placeholder="Last name"
            autoComplete="family-name"
            defaultValue={lastName}
            onChange={handleChange}
            onBlur={(event) => handleLeave(event.currentTarget, lastName)}
          />
        </div>
        <p className="mt-1 wrap-anywhere text-muted-foreground">{email}</p>
        <p role="alert" className="mt-1 text-sm text-destructive empty:hidden">
          {status === "error" && "The name is not saved yet. Trying again…"}
        </p>
      </div>
    </div>
  );
}

/** As wide as the name in it, so that both read as one. */
const NamePart = (props: ComponentProps<"textarea">) => (
  <textarea
    rows={1}
    maxLength={MAX_USER_NAME_LENGTH}
    className="block field-sizing-content max-w-full resize-none [scrollbar-width:none] rounded-lg bg-transparent px-1.5 font-title text-title wrap-anywhere transition-colors outline-none placeholder:text-muted-foreground hover:bg-muted focus:bg-muted"
    onKeyDown={(event) => {
      if (event.key === "Enter" && !event.nativeEvent.isComposing) {
        // A name has one line.
        event.preventDefault();
        event.currentTarget.blur();
      }
    }}
    {...props}
  />
);
