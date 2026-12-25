"use client";

import { Suspense, useRef, type ReactNode, type RefObject } from "react";

import { Glide } from "@/components/glide";
import { useCurrentPath } from "@/lib/current-path";

/** The part of the sidebar that scrolls. The mark of the current view glides in it. */
export function SidebarContent({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <div
      ref={content}
      // The marks lie behind all links, on the way from one to another.
      className="isolate flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pt-1 pb-6 not-hover:not-focus-within:[scrollbar-color:transparent_transparent]"
    >
      {children}
      <Suspense>
        <MarkGlide content={content} />
      </Suspense>
    </div>
  );
}

/** Reads the path itself, so that it only looks for the mark when that changes. */
function MarkGlide({ content }: { content: RefObject<HTMLDivElement | null> }) {
  return (
    <Glide
      within={content}
      selector="[data-glide^=current]"
      on={useCurrentPath()}
    />
  );
}
