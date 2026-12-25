"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import { pageGridClass } from "@/lib/pages/page-grid";

const OutlineSlotContext = createContext<HTMLElement | null>(null);

/** Where the editor puts the headings of the page. */
export const useOutlineSlot = () => useContext(OutlineSlotContext);

/**
 * A page or folder with what there is to know about it. In a wide window that is a column
 * next to the text. Otherwise, only `related` is shown, below the text.
 */
export function PageLayout({
  label,
  details,
  related,
  children,
}: {
  /** The name of the column, such as "About this page". */
  label: string;
  details: ReactNode;
  /** The pages around this one. */
  related: ReactNode;
  children: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <OutlineSlotContext value={slot}>
      <div data-info="" className={pageGridClass}>
        <article className="max-w-2xl min-w-0">{children}</article>
        <aside aria-label={label} className="max-xl:max-w-2xl">
          <div className="xl:sticky xl:top-16 xl:-mx-2 xl:flex xl:max-h-[calc(100dvh-6rem)] xl:flex-col xl:gap-7 xl:overflow-y-auto xl:overscroll-contain xl:px-2 xl:pt-2.5 xl:pb-2">
            <div className="grid gap-1 text-sm text-muted-foreground empty:hidden max-xl:hidden">
              {details}
            </div>
            <div ref={setSlot} className="empty:hidden max-xl:hidden" />
            {related}
          </div>
        </aside>
      </div>
    </OutlineSlotContext>
  );
}
