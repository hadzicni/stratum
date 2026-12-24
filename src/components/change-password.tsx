"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  isCasualClose,
} from "@/components/ui/dialog";
import { useOfferUndo } from "@/components/undo";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";

/** Returns an error message, or undefined once the password is changed. */
async function changePassword(formData: FormData): Promise<string | undefined> {
  const newPassword = String(formData.get("new-password"));
  if (newPassword !== formData.get("repeated-password")) {
    return "The new passwords do not match.";
  }
  // Uses the HTTP route because only that is rate limited.
  const { error } = await authClient.changePassword({
    currentPassword: String(formData.get("current-password")),
    newPassword,
    revokeOtherSessions: true,
  });
  return error ? getAuthErrorMessage(error) : undefined;
}

/** Changes the password once the current one was entered. */
export function ChangePassword({ email }: { email: string }) {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Next.js keeps hidden pages, so close the dialog when leaving.
  useEffect(() => () => setOpen(false), []);

  /** Returns the first field that has something in it. */
  const findTyped = () =>
    [
      ...(formRef.current?.querySelectorAll<HTMLInputElement>(
        "input[type=password]",
      ) ?? []),
    ].find(({ value }) => value);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(undefined);
    setPending(true);
    const message = await changePassword(formData).catch(() =>
      getAuthErrorMessage({ status: 0 }),
    );
    setPending(false);
    if (message) {
      setError(message);
      return;
    }
    setOpen(false);
    offerUndo({
      message: "Password changed. All other devices were signed out.",
    });
    // The list of devices is another one now.
    router.refresh();
  }

  return (
    <div>
      <Button
        variant="outline"
        size="sm"
        aria-label="Change password"
        onClick={() => setOpen(true)}
      >
        Change
      </Button>
      <Dialog
        open={open}
        onOpenChange={(open, { reason }) => {
          const typed = isCasualClose(reason) && findTyped();
          // A click next to the dialog or a swipe should not discard what was typed.
          if (typed) {
            typed.focus();
          } else {
            setOpen(open);
            setError(undefined);
          }
        }}
      >
        <DialogContent
          title="Change your password"
          description="This signs out all your other devices."
        >
          {/* POST keeps the passwords out of the URL if JavaScript is not ready. */}
          <form
            ref={formRef}
            method="post"
            onSubmit={handleSubmit}
            className="space-y-4"
          >
            {/* Tells password managers which account to update. */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              defaultValue={email}
              hidden
              readOnly
            />
            <FormField
              label="Current password"
              name="current-password"
              type="password"
              autoComplete="current-password"
            />
            <FormField
              label="New password"
              name="new-password"
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            />
            <FormField
              label="Repeat new password"
              name="repeated-password"
              type="password"
              autoComplete="new-password"
            />
            <p role="alert" className="text-sm text-destructive empty:hidden">
              {error}
            </p>
            <DialogActions>
              <DialogClose
                render={<Button variant="ghost" />}
                disabled={pending}
              >
                Cancel
              </DialogClose>
              <Button type="submit" disabled={pending}>
                Change password
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
