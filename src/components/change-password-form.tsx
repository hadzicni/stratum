"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";

type Result = { error: string } | { message: string };

// Uses the HTTP route because only that is rate limited.
async function changePassword(formData: FormData): Promise<Result> {
  const newPassword = String(formData.get("new-password"));
  if (newPassword !== formData.get("repeated-password")) {
    return { error: "The new passwords do not match." };
  }
  const { error } = await authClient.changePassword({
    currentPassword: String(formData.get("current-password")),
    newPassword,
    revokeOtherSessions: true,
  });
  return error
    ? { error: getAuthErrorMessage(error) }
    : { message: "Password changed. All other devices were signed out." };
}

export function ChangePasswordForm({ email }: { email: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [result, setResult] = useState<Result>();
  const [pending, setPending] = useState(false);

  // Next.js keeps hidden pages in the document, so clear the passwords when
  // leaving.
  useEffect(() => {
    const form = formRef.current;
    return () => {
      form?.reset();
      setResult(undefined);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setResult(undefined);
    setPending(true);
    const next = await changePassword(new FormData(form)).catch(() => ({
      error: getAuthErrorMessage({ status: 0 }),
    }));
    if ("message" in next) {
      form.reset();
    }
    setResult(next);
    setPending(false);
  }

  return (
    // POST keeps the passwords out of the URL if JavaScript is not ready yet.
    <form
      ref={formRef}
      method="post"
      onSubmit={handleSubmit}
      className="max-w-sm space-y-4"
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
        {result && "error" in result && result.error}
      </p>
      <p role="status" className="text-sm empty:hidden">
        {result && "message" in result && result.message}
      </p>
      <Button type="submit" disabled={pending}>
        Change password
      </Button>
    </form>
  );
}
