"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { Transaction } from "@tiptap/pm/state";
import { useEditorState } from "@tiptap/react";
import {
  CaseSensitiveIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  XIcon,
} from "lucide-react";

import { getFrame } from "@/components/editor/position";
import { useOutlineSlot } from "@/components/pages/page-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getFound,
  MAX_MATCHES,
  replaceAll,
  replaceCurrent,
  selectCurrent,
  setSearch,
  stepToMatch,
} from "@/lib/editor/find";
import { FIND } from "@/lib/pages/open-find";
import { cn } from "@/lib/utils";

/** Finds a text in the page and replaces it. */
export function FindBar({ editor }: { editor: Editor }) {
  const bar = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  /** What the user selected before, to search for. */
  const [initial, setInitial] = useState("");
  // Next to a board, the page is only a part of what is in the window.
  const isWholeView = useOutlineSlot() !== null;

  const show = useEffectEvent(() => {
    if (editor.isDestroyed) {
      return;
    }
    if (open) {
      field.current?.select();
      return;
    }
    const { doc, selection } = editor.state;
    const text = doc.textBetween(selection.from, selection.to, "\n");
    setInitial(text.includes("\n") ? "" : text.slice(0, 200));
    setOpen(true);
  });

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const { target } = event;
    if (
      event.key.toLowerCase() !== "f" ||
      !(event.metaKey || event.ctrlKey) ||
      event.altKey ||
      event.shiftKey ||
      editor.isDestroyed ||
      !(target instanceof HTMLElement) ||
      // Pressed once more, it opens the search of the browser.
      bar.current?.contains(target)
    ) {
      return;
    }
    const inPage =
      getFrame(editor).contains(target) ||
      (isWholeView && target === document.body);
    if (inPage) {
      event.preventDefault();
      show();
    }
  });

  useEffect(() => {
    const onFind = () => show();
    const onKeyDown = (event: KeyboardEvent) => handleKeyDown(event);
    window.addEventListener(FIND, onFind);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(FIND, onFind);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (!open) {
    return null;
  }
  return (
    <div
      ref={bar}
      role="search"
      aria-label="Find in this page"
      className="fixed top-4 right-4 z-40 grid w-84 max-w-[calc(100vw-1rem)] animate-in gap-1 rounded-lg border bg-popover p-1.5 text-popover-foreground shadow-raised duration-calm ease-settle fade-in slide-in-from-top-2 max-sm:top-2 max-sm:right-2"
    >
      <FindFields
        editor={editor}
        field={field}
        initial={initial}
        onClose={() => {
          setOpen(false);
          editor.view.focus();
        }}
      />
    </div>
  );
}

function FindFields({
  editor,
  field,
  initial,
  onClose,
}: {
  editor: Editor;
  field: React.RefObject<HTMLInputElement | null>;
  initial: string;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const [matchCase, setMatchCase] = useState(false);
  const [replacement, setReplacement] = useState("");
  const [replaced, setReplaced] = useState<number>();
  const found = useEditorState({
    editor,
    selector: ({ editor }) => {
      const found = getFound(editor.state);
      return found && { count: found.matches.length, at: found.current + 1 };
    },
  });

  /** Changes the page or where the search is, and brings the match into view. */
  function apply(tr: Transaction | null) {
    if (tr) {
      editor.view.dispatch(tr);
    }
    const current = selectCurrent(editor.state);
    if (current) {
      editor.view.dispatch(current.setMeta("addToHistory", false));
      requestAnimationFrame(() =>
        editor.view.dom
          .querySelector('[data-found="current"]')
          ?.scrollIntoView({ block: "center" }),
      );
    }
  }

  const search = useEffectEvent(() =>
    apply(setSearch(editor.state, text ? { text, matchCase } : null)),
  );
  useEffect(() => search(), [text, matchCase]);
  useEffect(
    () => () => {
      if (!editor.isDestroyed) {
        editor.view.dispatch(setSearch(editor.state, null));
      }
    },
    [editor],
  );

  function step(by: 1 | -1) {
    setReplaced(undefined);
    apply(stepToMatch(editor.state, by));
  }

  function replaceOne() {
    setReplaced(undefined);
    apply(replaceCurrent(editor.state, replacement));
  }

  function replaceEvery() {
    const change = replaceAll(editor.state, replacement);
    if (change) {
      editor.view.dispatch(change.tr);
      setReplaced(change.count);
    }
  }

  // The buttons stay enabled without any match, since the focus could be on one of them.
  const count = found?.count ?? 0;
  const status =
    replaced !== undefined
      ? `${replaced} replaced`
      : !text
        ? ""
        : count === 0
          ? "No matches"
          : `${found!.at} of ${count}${count === MAX_MATCHES ? "+" : ""}`;

  return (
    <div
      className="contents"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-0.5">
        <Input
          ref={field}
          autoFocus
          aria-label="Find"
          placeholder="Find"
          autoComplete="off"
          value={text}
          className="h-8 min-w-0 flex-1 text-sm pointer-coarse:text-base"
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            setReplaced(undefined);
            setText(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              step(event.shiftKey ? -1 : 1);
            }
          }}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Match case"
          title="Match case"
          aria-pressed={matchCase}
          className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
          onClick={() => setMatchCase(!matchCase)}
        >
          <CaseSensitiveIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous match"
          title="Previous match (⇧ Enter)"
          onClick={() => step(-1)}
        >
          <ChevronUpIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next match"
          title="Next match (Enter)"
          onClick={() => step(1)}
        >
          <ChevronDownIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close"
          title="Close (Esc)"
          onClick={onClose}
        >
          <XIcon />
        </Button>
      </div>
      <div className="flex items-center gap-1">
        <Input
          aria-label="Replace with"
          placeholder="Replace with"
          autoComplete="off"
          value={replacement}
          className="h-8 min-w-0 flex-1 text-sm pointer-coarse:text-base"
          onChange={(event) => setReplacement(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              replaceOne();
            }
          }}
        />
        <Button variant="ghost" size="sm" onClick={replaceOne}>
          Replace
        </Button>
        <Button variant="ghost" size="sm" onClick={replaceEvery}>
          All
        </Button>
      </div>
      <p
        role="status"
        className={cn(
          "px-2.5 text-sm text-muted-foreground tabular-nums",
          !status && "sr-only",
        )}
      >
        {status}
      </p>
    </div>
  );
}
