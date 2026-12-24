import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/auth-form";
import { RegisterLink } from "@/components/register-link";

export const metadata: Metadata = {
  title: "Sign in · Stratum",
};

export default function LoginPage() {
  return (
    <>
      <div className="space-y-2">
        <h1 className="text-title font-bold">Sign in</h1>
        <p className="text-muted-foreground">
          Your pages, your tasks and a calm week.
        </p>
      </div>
      <LoginForm />
      <Suspense>
        <RegisterLink />
      </Suspense>
    </>
  );
}
