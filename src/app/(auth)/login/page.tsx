import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/auth-form";
import { RegisterLink } from "@/components/auth/register-link";
import { LegalLinks } from "@/components/legal/legal-links";

export const metadata: Metadata = {
  title: "Sign in · Stratum",
};

export default function LoginPage() {
  return (
    <>
      <h1 className="font-title text-title">Sign in</h1>
      <LoginForm />
      <Suspense>
        <RegisterLink />
      </Suspense>
      <Suspense>
        <LegalLinks />
      </Suspense>
    </>
  );
}
