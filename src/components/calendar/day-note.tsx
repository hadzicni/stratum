"use client";

import { useRouter } from "next/navigation";
import { NotebookPenIcon } from "lucide-react";

import { openDayNoteAction } from "@/app/page-actions";
import { setCreatedPage } from "@/components/pages/new-page";
import { Button } from "@/components/ui/button";
import { VIEW_CHANGE, ViewLink } from "@/components/shared/view-link";
import { getDayNoteLabel, type DayNote } from "@/lib/pages/day-note";
import { cn } from "@/lib/utils";
import { useServerChange } from "@/hooks/use-server-change";

/** Returns a function that opens the page of a day, and creates it if needed. */
export function useOpenDayNote() {
  const router = useRouter();
  const [opening, startOpen] = useServerChange();

  const openDayNote = (day: string) =>
    startOpen(async () => {
      const { id, created } = await openDayNoteAction(day);
      if (created) {
        setCreatedPage(id);
      }
      router.push(`/pages/${id}`, { transitionTypes: [VIEW_CHANGE] });
    });

  return { openDayNote, opening };
}

/** Starts the page of a day that has none. */
export function NewDayNoteButton({
  day,
  className,
}: {
  day: string;
  className?: string;
}) {
  const { openDayNote, opening } = useOpenDayNote();
  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      disabled={opening}
      onClick={() => openDayNote(day)}
    >
      <NotebookPenIcon />
      <span className="max-sm:sr-only">Write a note</span>
    </Button>
  );
}

/** The page of a day as a sheet with the start of its text. */
export function DayNoteSheet({ note }: { note: DayNote }) {
  return (
    <ViewLink
      href={`/pages/${note.id}`}
      aria-label={getDayNoteLabel(note.day)}
      className="block rounded-lg bg-card px-4 py-3 shadow-card transition-[translate,box-shadow] duration-calm ease-settle hover:-translate-y-0.5 hover:shadow-resting active:translate-y-0"
    >
      <span className="line-clamp-2 wrap-anywhere">
        {note.excerpt.trim() || (
          <span className="text-muted-foreground">Note of the day</span>
        )}
      </span>
    </ViewLink>
  );
}

/** A small sheet that says that a day has a page. */
export function DayNoteMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex h-3.5 w-3 shrink-0 flex-col justify-center gap-0.5 rounded-[3px] bg-card px-0.5 text-day shadow-card dark:bg-foreground/15",
        className,
      )}
    >
      <span className="h-px w-full bg-current" />
      <span className="h-px w-2/3 bg-current" />
    </span>
  );
}
