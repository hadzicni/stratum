"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { BirthDatePicker } from "@/components/birth-date-picker";
import { FormField } from "@/components/form-field";
import { NewPasswordField } from "@/components/new-password-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { getAuthErrorMessage } from "@/lib/auth-error";
import { useBrowserToday } from "@/lib/use-browser-today";
import { MAX_USER_NAME_LENGTH } from "@/lib/user-name";

function AuthForm({
  submitLabel,
  pendingLabel,
  submit,
  children,
}: {
  submitLabel: string;
  pendingLabel: string;
  /** Returns an error message, or undefined once the user is signed in. */
  submit: (formData: FormData) => Promise<string | undefined>;
  children: ReactNode;
}) {
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // Next.js keeps hidden pages in the document, so clear the passwords when
  // leaving.
  useEffect(() => {
    const fields = form.current!.querySelectorAll<HTMLInputElement>(
      "input[type=password]",
    );
    return () => {
      fields.forEach((field) => {
        field.value = "";
      });
      setError(undefined);
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(undefined);
    setPending(true);
    const message = await submit(formData).catch(() =>
      getAuthErrorMessage({ status: 0 }),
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
    <form
      ref={form}
      method="post"
      onSubmit={handleSubmit}
      className="space-y-4"
    >
      {children}
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <Button
        type="submit"
        size="lg"
        className="mt-2 w-full"
        disabled={pending}
      >
        {pending ? pendingLabel : submitLabel}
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
  return error ? getAuthErrorMessage(error) : undefined;
}

async function register(formData: FormData) {
  const firstName = String(formData.get("first-name")).trim();
  const lastName = String(formData.get("last-name")).trim();
  const password = String(formData.get("password"));
  if (!firstName || !lastName) {
    return "Enter your first and last name.";
  }
  if (password !== formData.get("repeated-password")) {
    return "The passwords do not match.";
  }
  const { error } = await authClient.signUp.email({
    name: firstName,
    lastName,
    birthDate: String(formData.get("birth-date")) || undefined,
    email: String(formData.get("email")),
    password,
  });
  return error ? getAuthErrorMessage(error) : undefined;
}

export function LoginForm() {
  return (
    <AuthForm submitLabel="Sign in" pendingLabel="Signing in…" submit={signIn}>
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
      />
    </AuthForm>
  );
}

function OptionalBirthDate() {
  const id = useId();
  const [birthDate, setBirthDate] = useState<string | null>(null);
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        Date of birth{" "}
        <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <input type="hidden" name="birth-date" value={birthDate ?? ""} />
      <BirthDatePicker
        id={id}
        value={birthDate}
        today={useBrowserToday()}
        onChange={setBirthDate}
      />
    </div>
  );
}

export function RegisterForm() {
  return (
    <AuthForm
      submitLabel="Create account"
      pendingLabel="Creating account…"
      submit={register}
    >
      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="First name"
          name="first-name"
          autoComplete="given-name"
          maxLength={MAX_USER_NAME_LENGTH}
        />
        <FormField
          label="Last name"
          name="last-name"
          autoComplete="family-name"
          maxLength={MAX_USER_NAME_LENGTH}
        />
      </div>
      <OptionalBirthDate />
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
      />
      <NewPasswordField label="Password" name="password" />
      <FormField
        label="Repeat password"
        name="repeated-password"
        type="password"
        autoComplete="new-password"
      />
    </AuthForm>
  );
}
