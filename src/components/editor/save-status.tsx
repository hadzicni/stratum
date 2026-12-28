"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "lucide-react";

import { useDatePreferences } from "@/components/shared/date-preferences";
import { getBrowserTimeZone } from "@/lib/dates/browser-time-zone";
import type { AutosaveStatus } from "@/lib/autosave";
import { formatTime } from "@/lib/dates/today";
import { useLastSave } from "@/lib/pages/page-changes";
import { cn } from "@/lib/utils";

const SHOWN_FOR_MS = 4_000;

/** Says for a moment when the page was saved, and as long as something is not. */
export function SaveStatus({
  id,
  status = "saved",
  problem,
}: {
  id: string;
  status?: AutosaveStatus;
  /** Why the text was refused. */
  problem?: string;
}) {
  const { clock } = useDatePreferences();
  const savedAt = useLastSave(id);
  // The save that needs no more attention, such as one from before the page was opened.
  const [seen, setSeen] = useState(savedAt);
  const recent = savedAt !== seen;
  const failure = {
    missing:
      "Not saved, because this page was deleted somewhere else. Once it is restored, it saves itself.",
    "signed-out":
      "Not saved, because you are signed out. Sign in in another tab, then this page saves itself.",
    refused: `Not saved. ${problem ?? ""}`,
    error: "Not saved yet. Trying again…",
  }[status as string];
  const failed = failure !== undefined;
  const message =
    failure ??
    (status === "conflict"
      ? "Not saved"
      : // The last time stays while the user types on, instead of coming and going.
        status === "saving" && !recent
        ? "Saving…"
        : undefined);

  useEffect(() => {
    const timer = setTimeout(() => setSeen(savedAt), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [savedAt]);

  return (
    <div
      role={failed ? "alert" : "status"}
      // Would interrupt a screen reader with every pause while typing.
      aria-live={message ? undefined : "off"}
      className={cn(
        "pointer-events-none fixed right-4 bottom-4 z-30 flex max-w-[calc(100vw-2rem)] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-[opacity,visibility] duration-calm max-md:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] md:max-w-sm",
        failed
          ? "bg-popover text-destructive shadow-raised"
          : "bg-background/90 text-muted-foreground",
        !message && !recent && "invisible opacity-0",
        // A save that is done quickly only says that it is done.
        status === "saving" && message && "delay-700",
      )}
    >
      {message ??
        // Also while it fades out.
        (savedAt && (
          <>
            <CheckIcon aria-hidden="true" className="size-3.5" />
            Saved at {formatTime(savedAt, getBrowserTimeZone(), clock)}
          </>
        ))}
    </div>
  );
}
