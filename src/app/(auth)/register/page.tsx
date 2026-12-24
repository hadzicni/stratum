import type { Metadata } from "next";
import Link from "next/link";

import { RegisterForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Create account · Stratum",
};

export default function RegisterPage() {
  return (
    <>
      <h1 className="text-title font-bold">Create account</h1>
      <RegisterForm />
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
