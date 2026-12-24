"use client";

import { ErrorMessage } from "@/components/error-message";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center px-6 pb-20">
      <ErrorMessage retry={retry} />
    </main>
  );
}
