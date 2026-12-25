"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

/** A number that rolls to its new value, up when it grows and down otherwise. */
export function Count({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const [{ current, previous }, setShown] = useState<{
    current: number;
    previous?: number;
  }>({ current: value });
  if (value !== current) {
    setShown({ current: value, previous: current });
  }

  if (previous === undefined) {
    return <span className={cn("tabular-nums", className)}>{current}</span>;
  }
  return (
    <span
      className={cn("count", className)}
      data-down={current < previous ? "" : undefined}
      // Otherwise it would roll again whenever the view is shown again.
      onAnimationEnd={() => setShown({ current })}
    >
      <span key={`old-${previous}-${current}`} data-old="" aria-hidden="true">
        {previous}
      </span>
      <span key={`new-${previous}-${current}`} data-new="">
        {current}
      </span>
    </span>
  );
}
