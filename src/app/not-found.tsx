import type { Metadata } from "next";
import Link from "next/link";

import { Drawing } from "@/components/shared/drawing";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not found · Stratum" };

/** For addresses that lead nowhere, outside of the app with its sidebar. */
export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6 pb-20">
      <Drawing name="missing" className="-ml-3.5" />
      <h1 className="font-title text-title">Nothing here</h1>
      <p className="max-w-md text-muted-foreground">
        This address leads nowhere. The link may be incomplete.
      </p>
      <Link href="/" className={buttonVariants()}>
        Go to your board
      </Link>
    </main>
  );
}
