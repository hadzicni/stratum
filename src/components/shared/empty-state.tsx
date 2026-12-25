import type { ReactNode } from "react";

import { Drawing, type DrawingName } from "@/components/shared/drawing";

/** Says what belongs here, instead of tasks or pages. */
export function EmptyState({
  drawing,
  title,
  children,
}: {
  drawing: DrawingName;
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <Drawing name={drawing} className="-ml-3.5" />
      <h2 className="mt-4 font-title text-2xl tracking-tight">{title}</h2>
      <p className="mt-1 max-w-sm text-muted-foreground">{children}</p>
    </section>
  );
}
