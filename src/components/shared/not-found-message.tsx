import type { ReactNode } from "react";

import { Drawing } from "@/components/shared/drawing";
import { ViewLink } from "@/components/shared/view-link";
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
    <div className="mx-auto flex w-full max-w-[44rem] flex-col items-start gap-4 md:wide:pt-13">
      <Drawing name="missing" className="-ml-3.5" />
      <h1 className="font-title text-title">{title}</h1>
      <p className="max-w-md text-muted-foreground">{children}</p>
      <ViewLink href="/board" className={buttonVariants()}>
        Go to your board
      </ViewLink>
    </div>
  );
}
