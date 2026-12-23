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
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Stratum</p>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      </div>
      <LoginForm />
      <Suspense>
        <RegisterLink />
      </Suspense>
    </>
  );
}
