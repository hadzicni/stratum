import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/components/auth/auth-form";
import {
  DefaultRegisterTitle,
  RegisterTitle,
} from "@/components/auth/register-title";
import { LegalLinks } from "@/components/legal/legal-links";

export const metadata: Metadata = {
  title: "Create account · Stratum",
};

export default function RegisterPage() {
  return (
    <>
      <Suspense fallback={<DefaultRegisterTitle />}>
        <RegisterTitle />
      </Suspense>
      <RegisterForm />
      <Suspense>
        <LegalLinks
          registering
          className="mt-4 text-center text-balance [--step:7]"
        />
      </Suspense>
      <p className="mt-7 text-center text-muted-foreground [--step:7]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="rounded-sm font-medium text-primary underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
