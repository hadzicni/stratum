"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

import { Keys } from "@/components/shortcuts";
import { VIEW_CHANGE } from "@/components/view-link";
import type { PageSummary } from "@/db/pages";
import { startNavigation } from "@/lib/current-path";
import { getPageTitle } from "@/lib/page-tree";
import { useRecent } from "@/lib/recent";
import { LAST_PAGE_KEY, VIEW_KEYS } from "@/lib/shortcuts";
import { useShortcut } from "@/lib/use-shortcut";

const WAITS_FOR_MS = 4_000;

/** Opens a view with "g" and a letter, and shows the letters to who waits for them. */
export function GoToKeys({ pages }: { pages: PageSummary[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [waiting, setWaiting] = useState(false);
  const recentIds = useRecent(undefined);
  const lastPage = recentIds
    .filter((id) => pathname !== `/pages/${id}`)
    .flatMap((id) => pages.find((page) => page.id === id) ?? [])
    .at(0);
  const targets = [
    ...VIEW_KEYS,
    ...(lastPage
      ? [
          {
            key: LAST_PAGE_KEY,
            name: getPageTitle(lastPage),
            href: `/pages/${lastPage.id}` as const,
          },
        ]
      : []),
  ];

  useShortcut("g", () => setWaiting(true));

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Shift") {
      return;
    }
    setWaiting(false);
    const target = targets.find(({ key }) => key === event.key.toLowerCase());
    const combined = event.metaKey || event.ctrlKey || event.altKey;
    if ((target && !combined) || event.key === "Escape") {
      // The letter may also mean something in the current view.
      event.preventDefault();
      event.stopPropagation();
    }
    if (target && !combined) {
      startNavigation(target.href);
      router.push(target.href, { transitionTypes: [VIEW_CHANGE] });
    }
  });

  useEffect(() => {
    if (!waiting) {
      return;
    }
    const stop = () => setWaiting(false);
    const timer = setTimeout(stop, WAITS_FOR_MS);
    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("pointerdown", stop, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("pointerdown", stop, true);
    };
  }, [waiting]);

  return (
    <div
      role="status"
      data-waiting={waiting ? "" : undefined}
      // Someone who knows the letter is gone before it appears.
      className="pointer-events-none invisible fixed inset-x-0 bottom-20 z-40 flex translate-y-3 justify-center px-3 opacity-0 transition-[opacity,translate,visibility] duration-quick ease-settle data-waiting:visible data-waiting:translate-y-0 data-waiting:opacity-100 data-waiting:delay-250 data-waiting:duration-calm max-md:bottom-36"
    >
      <div className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-popover px-4 py-2.5 text-sm text-popover-foreground shadow-raised ring-1 ring-foreground/8">
        <span className="text-muted-foreground">Go to</span>
        {targets.map(({ key, name }) => (
          <span key={key} className="flex min-w-0 items-center gap-2">
            <Keys>{key}</Keys>
            <span className="max-w-40 truncate">{name}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
