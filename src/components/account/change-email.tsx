"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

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
import { authClient } from "@/lib/auth/auth-client";
import { getAuthErrorMessage } from "@/lib/auth/auth-error";

/** Changes the email that the user signs in with once the password was entered. */
export function ChangeEmail({ email }: { email: string }) {
  const router = useRouter();
  const offerUndo = useOfferUndo();
  const newEmailRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  // Next.js keeps hidden pages, so close the dialog when leaving.
  useEffect(() => () => setOpen(false), []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newEmail = String(formData.get("new-email")).trim().toLowerCase();
    if (newEmail === email) {
      setError("This is already your email.");
      return;
    }
    setError(undefined);
    setPending(true);
    // Uses the HTTP route because only that is rate limited. The password is asked for by
    // Stratum, so `changeEmail()` does not know it.
    const result = await authClient
      .$fetch("/change-email", {
        method: "POST",
        body: { newEmail, password: String(formData.get("password")) },
      })
      .catch(() => ({ error: { status: 0 } }));
    setPending(false);
    if (result.error) {
      setError(getAuthErrorMessage(result.error));
      return;
    }
    setOpen(false);
    offerUndo({ message: `Your email is now ${newEmail}` });
    router.refresh();
  }

  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="-mr-2.5"
        aria-label="Change email"
        onClick={() => setOpen(true)}
      >
        Change
      </Button>
      <Dialog
        open={open}
        onOpenChange={(open, { reason }) => {
          // A click next to the dialog or a swipe should not discard what was typed.
          if (isCasualClose(reason) && newEmailRef.current?.value) {
            newEmailRef.current.focus();
          } else {
            setOpen(open);
            setError(undefined);
          }
        }}
      >
        <DialogContent
          title="Change your email"
          description={`You sign in with ${email} now, and with the new one from then on. No email is sent to check it, so look twice.`}
        >
          {/* POST keeps the password out of the URL if JavaScript is not ready. */}
          <form method="post" onSubmit={handleSubmit} className="space-y-4">
            <FormField
              ref={newEmailRef}
              label="New email"
              name="new-email"
              type="email"
              autoComplete="email"
            />
            <PasswordField
              label="Password"
              name="password"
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
              <Button type="submit" disabled={pending}>
                Change email
              </Button>
            </DialogActions>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
