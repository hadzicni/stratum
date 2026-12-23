import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Create account · Stratum",
};

export default function RegisterPage() {
  return (
    <>
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Stratum</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create account
        </h1>
      </div>
      <RegisterForm />
      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="text-foreground underline underline-offset-4"
        >
          Sign in
        </Link>
      </p>
    </>
  );
}
