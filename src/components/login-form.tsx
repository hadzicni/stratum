"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

function getErrorMessage(status: number): string {
  if (status === 400 || status === 401) {
    return "Incorrect email or password.";
  }
  if (status === 429) {
    return "Too many attempts. Wait a few seconds and try again.";
  }
  return "Could not sign in. Try again.";
}

export function LoginForm() {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(undefined);
    setPending(true);
    // Goes through the HTTP route because only that is rate limited.
    const result = await authClient.signIn
      .email({
        email: String(formData.get("email")),
        password: String(formData.get("password")),
      })
      .catch(() => ({ error: { status: 0 } }));
    if (result.error) {
      setError(getErrorMessage(result.error.status));
      setPending(false);
      return;
    }
    // A full page load drops anything cached for a previous user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    // POST keeps the password out of the URL if JavaScript is not ready yet.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </div>
      <div className="space-y-2">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <Button type="submit" className="w-full" disabled={pending}>
        Sign in
      </Button>
    </form>
  );
}
