import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/components/auth/auth-form";
import { LegalLinks } from "@/components/legal/legal-links";

export const metadata: Metadata = {
  title: "Create account · Stratum",
};

export default function RegisterPage() {
  return (
    <>
      <div className="space-y-2">
        <h1 className="font-title text-title">Create account</h1>
        <p className="text-muted-foreground">
          A calm place for your pages and tasks, only for you.
        </p>
      </div>
      <RegisterForm />
      <Suspense>
        <LegalLinks registering />
      </Suspense>
      <p className="text-muted-foreground">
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
