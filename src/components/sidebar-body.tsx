"use client";

import { Suspense, useRef, type ReactNode, type RefObject } from "react";
import { usePathname } from "next/navigation";

import { Glide } from "@/components/glide";
import { SidebarContent } from "@/components/ui/sidebar";

/** The part of the sidebar that scrolls. The mark of the current view glides in it. */
export function SidebarBody({ children }: { children: ReactNode }) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <SidebarContent ref={content}>
      {children}
      <Suspense>
        <MarkGlide content={content} />
      </Suspense>
    </SidebarContent>
  );
}

/** Reads the path itself, so that it only looks for the mark when that changes. */
function MarkGlide({ content }: { content: RefObject<HTMLDivElement | null> }) {
  return (
    <Glide
      within={content}
      selector="[data-glide^=current]"
      on={usePathname()}
    />
  );
}
