import type { ReactNode } from "react";

import { Drawing } from "@/components/drawing";
import { buttonVariants } from "@/components/ui/button";
import { ViewLink } from "@/components/view-link";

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
      <Drawing name="missing" className="-ml-3.5" />
      <h1 className="font-title text-title">{title}</h1>
      <p className="max-w-md text-muted-foreground">{children}</p>
      <ViewLink href="/board" className={buttonVariants()}>
        Go to your board
      </ViewLink>
    </div>
  );
}
