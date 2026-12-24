"use client";

import { useEffect, useState, type FormEvent } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";

/** Deletes the account once the password was entered. */
export function DeleteAccount({
  email,
  losses,
}: {
  email: string;
  /** What is lost with it, such as "3 pages and 12 tasks". */
  losses: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Next.js keeps hidden pages, so close the dialog when leaving.
  useEffect(() => () => setOpen(false), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setError(undefined);
    setPending(true);
    // Uses the HTTP route because only that is rate limited.
    const result = await authClient
      .deleteUser({ password })
      .catch(() => ({ error: { status: 0 } }));
    if (result.error) {
      setError(getAuthErrorMessage(result.error));
      setPending(false);
      return;
    }
    // What this browser remembers belongs to the account too.
    localStorage.clear();
    // A full page load drops anything cached for this user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  }

  return (
    <div>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete account
      </Button>
      <Dialog
        open={open}
        onOpenChange={(open) => {
          setOpen(open);
          setError(undefined);
        }}
      >
        <DialogContent
          title="Delete your account?"
          description={`You lose ${losses}, and no one can bring them back. To keep a copy, download everything first.`}
          role="alertdialog"
        >
          {/* POST keeps the password out of the URL if JavaScript is not ready. */}
          <form method="post" onSubmit={handleSubmit} className="space-y-4">
            {/* Tells password managers which account it is. */}
            <input
              type="text"
              name="username"
              autoComplete="username"
              defaultValue={email}
              hidden
              readOnly
            />
            <FormField
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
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
              <Button type="submit" variant="destructive" disabled={pending}>
                Delete for good
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
