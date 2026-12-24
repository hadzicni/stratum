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
      <h1 className="text-title font-bold">Sign in</h1>
      <LoginForm />
      <Suspense>
        <RegisterLink />
      </Suspense>
    </>
  );
}
