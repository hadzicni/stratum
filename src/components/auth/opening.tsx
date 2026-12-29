"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * The first moment of the page: a circle grows, becomes the app icon and makes room for the
 * form. It is all in the styles for `data-opening`, so it does not wait for any code, and does
 * not come again on the way from one form to the other.
 */
export function Opening({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const [opening, setOpening] = useState(true);

  useEffect(() => {
    const animations = stage.current!.getAnimations({ subtree: true });
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(
      () => setOpening(false),
    );
  }, []);

  return (
    <div
      ref={stage}
      data-opening={opening ? "" : undefined}
      className="relative isolate grid min-h-dvh place-items-center px-6 py-10"
    >
      {children}
    </div>
  );
}
