"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">
        Something went wrong
      </h1>
      <p className="text-sm text-muted-foreground">
        Your tasks could not be loaded or saved.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
