import type { ReactNode } from "react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

/** Shown inside the app instead of something that does not exist. */
export function NotFoundMessage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-title font-bold">{title}</h1>
      <p className="max-w-md text-muted-foreground">{children}</p>
      <Link href="/" className={buttonVariants()}>
        Go to your board
      </Link>
    </div>
  );
}
