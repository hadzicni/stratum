"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { useRouter } from "next/navigation";

import type { ListedAccount } from "@/components/admin/account-row";
import { NewPasswordField } from "@/components/auth/new-password-field";
import { PasswordField } from "@/components/auth/password-field";
import { FormField } from "@/components/shared/form-field";
import { useOfferUndo } from "@/components/shared/undo";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { MAX_USER_NAME_LENGTH } from "@/lib/account/user-name";
import { authClient } from "@/lib/auth/auth-client";
import { getAuthErrorMessage } from "@/lib/auth/auth-error";

export type AccountDialogKind =
  | { kind: "new" }
  | { kind: "password" | "admin" | "delete"; account: ListedAccount };

/** What a dialog says, the route it asks and what it tells after that. */
function describe(dialog: AccountDialogKind) {
  if (dialog.kind === "new") {
    return {
      path: "/admin/create-account",
      title: "New account",
      description:
        "No email is sent. Tell them the password yourself, and they can change it in their profile.",
      submitLabel: "Create account",
      done: (form: FormData) => `Created an account for ${form.get("email")}`,
    };
  }
  const { name, contents } = dialog.account;
  switch (dialog.kind) {
    case "password":
      return {
        path: "/admin/set-password",
        title: `Set a new password for ${name}`,
        description:
          "This signs them out everywhere. No email is sent, so tell them the password yourself.",
        submitLabel: "Set password",
        done: () => `${name} has a new password`,
      };
    case "admin":
      return {
        path: "/admin/make-admin",
        title: `Make ${name} an admin?`,
        description:
          "They can do everything you can do here, also with your account.",
        submitLabel: "Make admin",
        done: () => `${name} is an admin now`,
      };
    case "delete":
      return {
        path: "/admin/delete-account",
        title: `Delete the account of ${name}?`,
        description: `They lose ${contents} and everything else, and no one can bring them back.`,
        submitLabel: "Delete for good",
        done: () => `Deleted the account of ${name}`,
      };
  }
}

/** Adds an account, or changes one once the admin has entered their own password. */
export function AccountDialog({
  dialog,
  open,
  onOpenChange,
  fallbackFocus,
}: {
  dialog: AccountDialogKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gets the focus when the row it came from is gone. */
  fallbackFocus: RefObject<HTMLElement | null>;
}) {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const formRef = useRef<HTMLFormElement>(null);
  const deleted = useRef(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const { path, title, description, submitLabel, done } = describe(dialog);
  const { kind } = dialog;

  // Next.js keeps hidden pages, so close the dialog when leaving.
  useEffect(() => () => onOpenChange(false), [onOpenChange]);

  /** Returns the first field that has something in it. */
  const findTyped = () =>
    [...(formRef.current?.querySelectorAll("input") ?? [])].find(
      ({ value }) => value,
    );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name));
    setError(undefined);
    setPending(true);
    // Uses the HTTP route because only that is rate limited.
    const result = await authClient
      .$fetch(path, {
        method: "POST",
        body:
          dialog.kind === "new"
            ? {
                firstName: get("first-name"),
                lastName: get("last-name"),
                email: get("email").trim(),
                newPassword: get("new-password"),
              }
            : {
                id: dialog.account.id,
                password: get("password"),
                ...(kind === "password" && {
                  newPassword: get("new-password"),
                }),
              },
      })
      .catch(() => ({ error: { status: 0 } }));
    setPending(false);
    if (result.error) {
      setError(getAuthErrorMessage(result.error));
      return;
    }
    deleted.current = kind === "delete";
    onOpenChange(false);
    offerUndo({ message: done(form) });
    router.refresh();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(open, { reason }) => {
        const typed = isCasualClose(reason) && findTyped();
        // A click next to the dialog or a swipe should not discard what was typed.
        if (typed) {
          typed.focus();
        } else {
          onOpenChange(open);
          setError(undefined);
        }
      }}
    >
      <DialogContent
        title={title}
        description={description}
        role={kind === "delete" ? "alertdialog" : "dialog"}
        finalFocus={() => {
          const gone = deleted.current;
          deleted.current = false;
          return gone ? fallbackFocus.current : true;
        }}
      >
        {/* POST keeps the passwords out of the URL if JavaScript is not ready. */}
        <form
          ref={formRef}
          method="post"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          {kind === "new" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <FormField
                  label="First name"
                  name="first-name"
                  autoComplete="off"
                  maxLength={MAX_USER_NAME_LENGTH}
                />
                <FormField
                  label="Last name"
                  name="last-name"
                  autoComplete="off"
                  maxLength={MAX_USER_NAME_LENGTH}
                />
              </div>
              <FormField
                label="Email"
                name="email"
                type="email"
                autoComplete="off"
              />
            </>
          )}
          {(kind === "new" || kind === "password") && (
            <NewPasswordField
              label={kind === "new" ? "Password" : "New password"}
              name="new-password"
              canGenerate
            />
          )}
          {kind !== "new" && (
            <PasswordField
              label="Your password"
              name="password"
              autoComplete="current-password"
            />
          )}
          <p role="alert" className="text-sm text-destructive empty:hidden">
            {error}
          </p>
          <DialogActions>
            <DialogClose render={<Button variant="ghost" />} disabled={pending}>
              Cancel
            </DialogClose>
            <Button
              type="submit"
              variant={kind === "delete" ? "destructive" : undefined}
              disabled={pending}
            >
              {submitLabel}
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
