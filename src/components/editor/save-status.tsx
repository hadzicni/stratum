import type { AutosaveStatus } from "@/lib/autosave";
import { cn } from "@/lib/utils";

/** Says when something is not saved. Saving as usual needs no attention. */
export function SaveStatus({
  status,
  problem,
}: {
  status: AutosaveStatus;
  problem?: string;
}) {
  const message =
    status === "missing"
      ? "This page was deleted somewhere else. Your last changes are not saved."
      : status === "error"
        ? (problem ?? "Not saved yet. Trying again…")
        : status === "conflict"
          ? "Not saved"
          : status === "saving"
            ? "Saving…"
            : "";
  const failed = status === "missing" || status === "error";

  return (
    <div
      role={failed ? "alert" : "status"}
      className={cn(
        "pointer-events-none fixed right-4 bottom-4 z-30 max-w-[calc(100vw-2rem)] rounded-md px-2.5 py-1.5 text-sm transition-opacity duration-calm max-md:bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.5rem)] md:max-w-sm",
        failed
          ? "bg-popover text-destructive shadow-raised"
          : "bg-background/90 text-muted-foreground",
        !message && "opacity-0",
        // A save that is done quickly stays unnoticed.
        status === "saving" && "delay-700",
      )}
    >
      {message}
    </div>
  );
}
