"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="w-full max-w-3xl space-y-4 px-4 py-14 sm:px-8">
      <h1 className="text-title font-bold">Something went wrong</h1>
      <p className="text-muted-foreground">
        Your workspace could not be loaded or saved.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
