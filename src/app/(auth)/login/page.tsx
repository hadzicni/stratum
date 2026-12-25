import { Suspense } from "react";
import type { Metadata } from "next";

import { LoginForm } from "@/components/auth-form";
import { LegalLinks } from "@/components/legal-links";
import { RegisterLink } from "@/components/register-link";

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
