"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useAutosave } from "@/hooks/use-autosave";
import { usePasteLimit } from "@/hooks/use-paste-limit";
import {
  announcePageChange,
  useRefreshOnPageChange,
} from "@/lib/pages/page-changes";
import { MAX_PAGE_TITLE_LENGTH, normalizeTitle } from "@/lib/pages/page-input";
import { savePageTitle } from "@/lib/pages/save-page";
import { UNTITLED } from "@/lib/pages/page-tree";

/** The title of a page, which saves itself while the user types. */
export function PageTitle({ id, title }: { id: string; title: string }) {
  const field = useRef<HTMLTextAreaElement>(null);
  // The title as the server last had it, which a save may replace.
  const known = useRef(title);
  const router = useRouter();
  const [conflict, setConflict] = useState<string>();
  /** Why the title was refused. */
  const [problem, setProblem] = useState<string>();
  const checkPaste = usePasteLimit();
  useRefreshOnPageChange(id);

  const { autosave, status } = useAutosave<string>(async (value) => {
    const result = await savePageTitle(id, value, known.current);
    if (result.status === "saved") {
      known.current = normalizeTitle(value);
      setConflict(undefined);
      announcePageChange(id);
      router.refresh();
    } else if (result.status === "conflict") {
      setConflict(result.title);
    } else if (result.status === "refused") {
      setProblem(result.reason);
    }
    return result.status;
  });

  useEffect(() => {
    // The title was changed elsewhere, for example in the sidebar.
    if (autosave.clean) {
      known.current = title;
      // Leaves a space at the end alone, because the user may go on typing.
      if (field.current && normalizeTitle(field.current.value) !== title) {
        field.current.value = title;
      }
    }
  }, [autosave, title]);

  useEffect(() => {
    if (field.current?.value === "") {
      field.current.focus();
    }
  }, []);

  function resolveConflict(keepMine: boolean) {
    if (conflict === undefined) {
      return;
    }
    known.current = conflict;
    if (!keepMine && field.current) {
      field.current.value = conflict;
    }
    setConflict(undefined);
    autosave.resolve(keepMine);
  }

  const failure = {
    error: " yet. Trying again…",
    missing: ", because this page was deleted somewhere else.",
    "signed-out": ", because you are signed out. Sign in in another tab.",
    refused: `. ${problem ?? ""}`,
  }[status as string];

  return (
    <>
      <h1 className="sr-only">{title || UNTITLED}</h1>
      <textarea
        ref={field}
        aria-label="Title"
        placeholder={UNTITLED}
        rows={1}
        maxLength={MAX_PAGE_TITLE_LENGTH}
        onPaste={checkPaste}
        className="block field-sizing-content w-full resize-none [scrollbar-width:none] bg-transparent font-title text-title wrap-anywhere outline-none placeholder:text-muted-foreground/60"
        defaultValue={title}
        onChange={(event) => {
          autosave.push(event.currentTarget.value);
        }}
        onBlur={() => autosave.flush()}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            autosave.flush();
            // Goes on with the content below the title.
            event.currentTarget
              .closest("article")
              ?.querySelector<HTMLElement>("[contenteditable=true]")
              ?.focus();
          }
        }}
      />
      <div role="alert">
        {status === "conflict" && conflict !== undefined && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm text-accent-foreground">
            <p className="mr-auto min-w-0 wrap-anywhere">
              The title was changed to &quot;{conflict || UNTITLED}&quot;
              somewhere else.
            </p>
            <Button
              variant="ghost"
              className="hover:bg-background"
              size="sm"
              onClick={() => resolveConflict(false)}
            >
              Use that title
            </Button>
            <Button size="sm" onClick={() => resolveConflict(true)}>
              Keep mine
            </Button>
          </div>
        )}
        {failure && (
          <p className="mt-2 text-sm text-destructive">
            The title is not saved{failure}
          </p>
        )}
      </div>
    </>
  );
}
