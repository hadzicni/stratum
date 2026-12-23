import type { Metadata } from "next";

import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Sign in · Stratum",
};

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-6 py-12">
      <div className="space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Stratum</p>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      </div>
      <LoginForm />
    </main>
  );
}
