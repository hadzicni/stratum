"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { pageGridClass } from "@/lib/pages/page-grid";
import { cn } from "@/lib/utils";

const OutlineSlotContext = createContext<HTMLElement | null>(null);

/** Where the editor puts the headings of the page. */
export const useOutlineSlot = () => useContext(OutlineSlotContext);

/**
 * A page or folder with what there is to know about it. In a wide window that is a column
 * next to the text (`aside`), and for a wide page in an even wider one. Otherwise, only `related` is shown, below the text.
 */
export function PageLayout({
  label,
  details,
  related,
  isWide = false,
  children,
}: {
  /** The name of the column, such as "About this page". */
  label: string;
  details: ReactNode;
  /** The pages around this one. */
  related: ReactNode;
  /** Whether the text takes all of the width that is left. */
  isWide?: boolean;
  children: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <OutlineSlotContext value={slot}>
      <div
        data-info={isWide ? "wide" : undefined}
        className={cn(
          pageGridClass,
          isWide &&
            "max-w-none md:px-6 aside:2xl:max-w-none aside:2xl:grid-cols-[minmax(0,1fr)_15rem]",
        )}
      >
        <article className={cn("min-w-0", !isWide && "max-w-2xl")}>
          {children}
        </article>
        <aside aria-label={label} className="max-aside:max-w-2xl">
          <div className="aside:sticky aside:top-16 aside:-mx-2 aside:flex aside:max-h-[calc(100dvh-6rem)] aside:flex-col aside:gap-7 aside:overflow-y-auto aside:overscroll-contain aside:px-2 aside:pt-2.5 aside:pb-2">
            <div className="grid gap-1 text-sm text-muted-foreground empty:hidden max-aside:hidden">
              {details}
            </div>
            <div ref={setSlot} className="empty:hidden max-aside:hidden" />
            {related}
          </div>
        </aside>
      </div>
    </OutlineSlotContext>
  );
}
