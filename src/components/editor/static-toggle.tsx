"use client";

import { useState, type ReactNode } from "react";

/** A toggle without the editor. What the user folds here is not saved. */
export function StaticToggle({
  initiallyOpen,
  children,
}: {
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div data-toggle="" data-open={open ? "" : undefined}>
      <button
        type="button"
        data-toggle-button=""
        aria-expanded={open}
        aria-label={open ? "Fold" : "Unfold"}
        onClick={() => setOpen(!open)}
      />
      <div data-toggle-content="">{children}</div>
    </div>
  );
}
