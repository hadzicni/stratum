"use client";

import {
  useId,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";

type AuthError = { status: number; code?: string };

function getErrorMessage({ status, code }: AuthError): string {
  if (status === 429) {
    return "Too many attempts. Wait a few seconds and try again.";
  }
  switch (code) {
    // The email is the only field the browser and the server may judge differently.
    case "VALIDATION_ERROR":
    case "INVALID_EMAIL":
      return "Enter a valid email address.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Incorrect email or password.";
    case "PASSWORD_TOO_SHORT":
      return `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`;
    case "PASSWORD_TOO_LONG":
      return "The password is too long.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "An account with this email already exists.";
    default:
      return "Something went wrong. Try again.";
  }
}

function Field({
  label,
  hint,
  ...props
}: ComponentProps<typeof Input> & { label: string; hint?: string }) {
  // Generated because Next.js keeps the previous page's form in the document.
  const id = useId();
  const hintId = useId();

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        aria-describedby={hint ? hintId : undefined}
        required
        {...props}
      />
      {hint && (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

function AuthForm({
  submitLabel,
  submit,
  children,
}: {
  submitLabel: string;
  /** Returns an error message, or undefined once the user is signed in. */
  submit: (formData: FormData) => Promise<string | undefined>;
  children: ReactNode;
}) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(undefined);
    setPending(true);
    const message = await submit(formData).catch(() =>
      getErrorMessage({ status: 0 }),
    );
    if (message) {
      setError(message);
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
      {children}
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <Button type="submit" className="w-full" disabled={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}

// Both forms use the HTTP route because only that is rate limited.

async function signIn(formData: FormData) {
  const { error } = await authClient.signIn.email({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  return error ? getErrorMessage(error) : undefined;
}

async function register(formData: FormData) {
  const name = String(formData.get("name")).trim();
  const password = String(formData.get("password"));
  if (!name) {
    return "Enter your name.";
  }
  if (password !== formData.get("repeated-password")) {
    return "The passwords do not match.";
  }
  const { error } = await authClient.signUp.email({
    name,
    email: String(formData.get("email")),
    password,
  });
  return error ? getErrorMessage(error) : undefined;
}

export function LoginForm() {
  return (
    <AuthForm submitLabel="Sign in" submit={signIn}>
      <Field label="Email" name="email" type="email" autoComplete="username" />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
      />
    </AuthForm>
  );
}

export function RegisterForm() {
  return (
    <AuthForm submitLabel="Create account" submit={register}>
      <Field label="Name" name="name" autoComplete="name" maxLength={100} />
      <Field label="Email" name="email" type="email" autoComplete="username" />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
      />
      <Field
        label="Repeat password"
        name="repeated-password"
        type="password"
        autoComplete="new-password"
      />
    </AuthForm>
  );
}
