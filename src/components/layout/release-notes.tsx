import { ArrowUpRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { formatFullDate } from "@/lib/dates/due-date";
import type { Release } from "@/lib/release";
import { getReleaseHref } from "@/lib/repository";

/** What a version changed, below its number and its day. */
export function ReleaseNotes({ release }: { release: Release }) {
  const { version, date, sections } = release;
  return (
    <>
      <header className="shrink-0 bg-sidebar px-6 pt-6 pb-5 max-sm:-mt-3 max-sm:pt-9 sm:px-8 sm:pt-7 sm:pb-6">
        <p className="text-sm text-muted-foreground">What&rsquo;s new</p>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4">
          <p className="font-title text-4xl font-light tracking-tight sm:text-5xl">
            {version}
          </p>
          {date && (
            <p className="text-sm text-muted-foreground">
              {formatFullDate(date)}
            </p>
          )}
        </div>
      </header>
      <div
        // Can be scrolled by keyboard.
        tabIndex={0}
        role="group"
        aria-label="Changes"
        className="min-h-28 overflow-y-auto overscroll-contain px-6 outline-none sm:px-8"
      >
        {sections.map(({ title, changes }) => (
          <section
            key={title}
            className="grid gap-x-6 border-b py-5 last:border-b-0 sm:grid-cols-[5rem_1fr] sm:py-6"
          >
            <h3 className="font-title text-xl font-light max-sm:mb-1.5">
              {title}
            </h3>
            <ul>
              {changes.map((change) => (
                <li key={change} className="py-1.5 text-pretty first:sm:pt-0.5">
                  {change}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-4 border-t px-6 py-3.5 sm:px-8">
        <a
          href={getReleaseHref(version)}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Release notes on GitHub
          <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        </a>
        <DialogClose render={<Button />}>Done</DialogClose>
      </footer>
    </>
  );
}
