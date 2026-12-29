"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

import { ARRIVING_KEY } from "@/lib/auth/arrival";

/**
 * Grows from the middle until it covers everything, and leads to the first view then. That
 * is another page load, where the same cover goes apart (`data-arriving`).
 */
export function Cover({ onCovered }: { onCovered: () => void }) {
  const cover = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // None with reduced motion, where the first view just comes.
    const animations = cover.current!.getAnimations();
    if (animations.length > 0) {
      try {
        sessionStorage.setItem(ARRIVING_KEY, "true");
      } catch {
        // The browser does not allow storage. The first view is there without it.
      }
    }
    let left = false;
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(
      () => {
        if (!left) {
          onCovered();
        }
      },
    );
    return () => {
      left = true;
    };
  }, [onCovered]);

  return createPortal(
    <div ref={cover} aria-hidden="true" className="cover" />,
    document.body,
  );
}
