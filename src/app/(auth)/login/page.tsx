import type { Metadata } from "next";
import Link from "next/link";

import { LoginForm } from "@/components/auth-form";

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
      <p className="text-sm text-muted-foreground">
        No account yet?{" "}
        <Link
          href="/register"
          className="text-foreground underline underline-offset-4"
        >
          Create one
        </Link>
      </p>
    </>
  );
}
