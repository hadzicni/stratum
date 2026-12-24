import { useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

const TONES = [
  "bg-stratum-1",
  "bg-stratum-2",
  "bg-stratum-3",
  "bg-stratum-4",
  "bg-stratum-5",
];

/**
 * A group of tasks next to its segment of the drill core, the column of layers
 * on the left. Deeper layers are darker; an overdue layer is rust.
 */
export function TaskLayer({
  depth,
  overdue,
  title,
  detail,
  children,
}: {
  /** The position in the core, starting at 0. */
  depth: number;
  overdue?: boolean;
  title: ReactNode;
  detail?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="relative pb-6 pl-6 last:pb-2 sm:pl-8"
    >
      <div
        aria-hidden="true"
        className={cn(
          "core-segment absolute top-0 -bottom-1 left-0 w-2.5",
          overdue ? "bg-overdue" : TONES[Math.min(depth, TONES.length - 1)],
        )}
      />
      <h2
        id={headingId}
        className="flex flex-wrap items-baseline gap-x-2 pt-0.5 pb-1 text-base font-semibold"
      >
        <span className={cn(overdue && "text-overdue")}>{title}</span>
        {detail && (
          <span className="font-normal text-muted-foreground">{detail}</span>
        )}
      </h2>
      {children}
    </section>
  );
}

/** Shown instead of tasks: a layer that has not settled yet. */
export function EmptyLayer({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="relative min-h-24 pt-0.5 pb-2 pl-6 sm:pl-8">
      <div
        aria-hidden="true"
        className="core-segment core-segment-empty absolute inset-y-0 left-0 w-2.5"
      />
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-muted-foreground">{children}</p>
    </section>
  );
}
