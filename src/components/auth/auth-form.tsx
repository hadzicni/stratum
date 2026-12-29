"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { CheckIcon } from "lucide-react";

import { Cover } from "@/components/auth/cover";
import { NewPasswordField } from "@/components/auth/new-password-field";
import { PasswordField } from "@/components/auth/password-field";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { useRootMark } from "@/hooks/use-root-mark";
import { MAX_USER_NAME_LENGTH } from "@/lib/account/user-name";
import { authClient } from "@/lib/auth/auth-client";
import { getAuthErrorMessage } from "@/lib/auth/auth-error";
import { storeTimeZone } from "@/lib/dates/browser-time-zone";
import { SESSION_DAYS } from "@/lib/auth/session-days";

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
  const [signedIn, setSignedIn] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // The halves of the app icon close until the first view is there.
  useRootMark("entering", pending);

  // Next.js keeps hidden pages in the document, so clear the passwords when
  // leaving.
  useEffect(() => {
    const fields =
      form.current!.querySelectorAll<HTMLInputElement>("[data-password]");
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
    // The first view already shows the right day.
    storeTimeZone();
    setSignedIn(true);
  }

  const enter = useCallback(() => {
    // A full page load drops anything cached for a previous user.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }, []);

  useEffect(() => {
    // The browser may keep this page as it was, and show it when the user goes back.
    function show({ persisted }: PageTransitionEvent) {
      if (persisted) {
        setPending(false);
        setSignedIn(false);
      }
    }
    window.addEventListener("pageshow", show);
    return () => window.removeEventListener("pageshow", show);
  }, []);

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
        className="mt-3 h-12 w-full rounded-xl"
        disabled={pending}
      >
        {pending ? pendingLabel : submitLabel}
      </Button>
      {signedIn && <Cover onCovered={enter} />}
    </form>
  );
}

// Both forms use the HTTP route because only that is rate limited.

async function signIn(formData: FormData) {
  const { error } = await authClient.signIn.email({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
    // Without it, the session ends with the browser.
    rememberMe: formData.has("remember"),
  });
  return error ? getAuthErrorMessage(error) : undefined;
}

async function register(formData: FormData) {
  const firstName = String(formData.get("first-name")).trim();
  const lastName = String(formData.get("last-name")).trim();
  if (!firstName || !lastName) {
    return "Enter your first and last name.";
  }
  const { error } = await authClient.signUp.email({
    name: firstName,
    lastName,
    email: String(formData.get("email")),
    password: String(formData.get("password")),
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
      <PasswordField
        label="Password"
        name="password"
        autoComplete="current-password"
      />
      <label className="flex w-fit cursor-pointer items-center gap-2.5 py-1 text-sm">
        <span className="relative grid size-[1.125rem] place-items-center">
          <input
            type="checkbox"
            name="remember"
            defaultChecked
            className="peer absolute inset-0 cursor-pointer appearance-none rounded-[5px] border-[1.5px] border-primary/65 bg-card transition-colors checked:border-primary checked:bg-primary hover:border-primary"
          />
          <CheckIcon
            aria-hidden="true"
            className="pointer-events-none relative hidden size-3 stroke-[3.5] text-primary-foreground peer-checked:block"
          />
        </span>
        Stay signed in for {SESSION_DAYS} days
      </label>
    </AuthForm>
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
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
      />
      <NewPasswordField label="Password" name="password" />
    </AuthForm>
  );
}
