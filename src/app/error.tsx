"use client";

import type { ComponentProps } from "react";

import { ErrorMessage } from "@/components/shared/error-message";

export default function ErrorPage(props: ComponentProps<typeof ErrorMessage>) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center px-6 pb-20">
      <ErrorMessage {...props} />
    </main>
  );
}
