import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A button that is a whole row of the details, for `DetailLabel` and `DetailValue`. */
export const detailRowClass =
  "flex h-10 w-full min-w-0 items-center gap-2.5 rounded-md px-2.5 text-left text-sm transition-colors select-none hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent aria-expanded:bg-accent pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground";

/** What a row is about. The name of its button says it too. */
export const DetailLabel = ({
  icon,
  children,
}: {
  icon: ReactNode;
  children: string;
}) => (
  <>
    {icon}
    <span aria-hidden="true" className="shrink-0 text-muted-foreground">
      {children}
    </span>
  </>
);

/** Stands out once something is chosen. */
export const DetailValue = ({
  isSet,
  className,
  children,
}: {
  isSet: boolean;
  className?: string;
  children: ReactNode;
}) => (
  <span
    className={cn(
      "ml-auto min-w-0 truncate",
      isSet ? "font-medium" : "text-muted-foreground",
      className,
    )}
  >
    {children}
  </span>
);
