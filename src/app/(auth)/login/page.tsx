import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/auth-form";
import { AuthTitle } from "@/components/auth/auth-title";
import { RegisterLink } from "@/components/auth/register-link";
import { LegalLinks } from "@/components/legal/legal-links";

export const metadata: Metadata = {
  title: "Sign in · Stratum",
};

export default function LoginPage() {
  return (
    <>
      <AuthTitle text="Stratum is just as you left it.">Welcome back</AuthTitle>
      <LoginForm />
      <Suspense>
        <RegisterLink />
      </Suspense>
      <Suspense>
        <LegalLinks className="mt-3 text-center [--step:7]" />
      </Suspense>
    </>
  );
}
