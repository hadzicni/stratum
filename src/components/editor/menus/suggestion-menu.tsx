"use client";

import {
  useEffect,
  useEffectEvent,
  useId,
  useState,
  type ReactNode,
} from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { clampLeft, toFrame } from "@/components/editor/position";
import { popupClass } from "@/components/ui/menu";
import type {
  createTypedQuery,
  TypedQuery,
} from "@/lib/editor/menus/typed-query";
import { cn } from "@/lib/utils";

const MAX_HEIGHT = 480;
/** With less room than this below the line, the menu may open above it. */
const MIN_HEIGHT = 280;
const EDGE = 12;

export type Suggestion = {
  id: string;
  icon: ReactNode;
  name: ReactNode;
  /** At the end of the line, such as how to type it instead. */
  detail?: ReactNode;
  /** Replaces what was typed. */
  pick: (range: Pick<TypedQuery, "from" | "to">) => void;
};

export type SuggestionGroup = {
  title: string;
  titleHidden?: boolean;
  suggestions: Suggestion[];
};

/** Offers something while the user types a query such as "/" and a name. */
export function SuggestionMenu({
  editor,
  query: { getQuery, close },
  label,
  width,
  getGroups,
  empty,
  note,
}: {
  editor: Editor;
  query: ReturnType<typeof createTypedQuery>;
  label: string;
  width: number;
  getGroups: (text: string) => SuggestionGroup[];
  /** Shown when nothing fits. */
  empty: string;
  /** Always shown at the end. */
  note?: string;
}) {
  const id = useId();
  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      const query = !editor.isDestroyed && getQuery(editor.state);
      if (!query) {
        return null;
      }
      const coords = editor.view.coordsAtPos(query.from);
      const { top, bottom, left } = toFrame(editor, coords);
      const roomBelow = window.innerHeight - coords.bottom - EDGE;
      const roomAbove = coords.top - EDGE;
      const above = roomBelow < MIN_HEIGHT && roomAbove > roomBelow;
      return {
        query,
        left: clampLeft(editor, left, width),
        top,
        bottom,
        above,
        maxHeight: Math.min(MAX_HEIGHT, above ? roomAbove : roomBelow),
      };
    },
  });
  const text = state?.query.text ?? "";
  const groups = state
    ? getGroups(text).filter(({ suggestions }) => suggestions.length > 0)
    : [];
  const suggestions = groups.flatMap(({ suggestions }) => suggestions);
  // The choice starts at the top again whenever the text changes.
  const [choice, setChoice] = useState({ text, index: 0 });
  const index =
    choice.text === text ? Math.min(choice.index, suggestions.length - 1) : 0;
  const open = state !== null;

  function pick(suggestion: Suggestion) {
    if (state) {
      const { from, to } = state.query;
      suggestion.pick({ from, to });
    }
  }

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") {
      close(editor);
      return true;
    }
    if (suggestions.length === 0 || event.isComposing) {
      return false;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const step = event.key === "ArrowDown" ? 1 : -1;
      setChoice({
        text,
        index: (index + step + suggestions.length) % suggestions.length,
      });
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      pick(suggestions[index]);
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (!open || editor.isDestroyed) {
      return;
    }
    // Comes before the editor, which skips keys that are already handled.
    function onKeyDown(event: KeyboardEvent) {
      if (handleKeyDown(event)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    const { dom } = editor.view;
    dom.addEventListener("keydown", onKeyDown, true);
    return () => dom.removeEventListener("keydown", onKeyDown, true);
  }, [editor, open]);

  // The cursor stays in the text, so the text field points to the choice.
  const activeId =
    open && suggestions.length > 0 ? `${id}-${suggestions[index].id}` : null;
  useEffect(() => {
    if (!activeId || editor.isDestroyed) {
      return;
    }
    const { dom } = editor.view;
    dom.setAttribute("aria-controls", id);
    dom.setAttribute("aria-activedescendant", activeId);
    document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    return () => {
      dom.removeAttribute("aria-controls");
      dom.removeAttribute("aria-activedescendant");
    };
  }, [editor, id, activeId]);

  if (!state) {
    return null;
  }
  return (
    <div
      className={cn(
        popupClass,
        "absolute z-30 overflow-y-auto overscroll-contain p-1",
        state.above && "-translate-y-full",
      )}
      style={{
        width,
        maxWidth: "100%",
        maxHeight: state.maxHeight,
        left: state.left,
        top: state.above ? state.top - 6 : state.bottom + 6,
      }}
      // Keeps the cursor in the text.
      onMouseDown={(event) => event.preventDefault()}
    >
      {suggestions.length > 0 ? (
        <div role="listbox" id={id} aria-label={label}>
          {groups.map(({ title, titleHidden, suggestions: members }) => (
            <div key={title} role="group" aria-label={title}>
              {!titleHidden && (
                <p
                  aria-hidden="true"
                  className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground"
                >
                  {title}
                </p>
              )}
              {members.map((suggestion) => {
                const position = suggestions.indexOf(suggestion);
                return (
                  <div
                    key={suggestion.id}
                    id={`${id}-${suggestion.id}`}
                    role="option"
                    aria-selected={position === index}
                    className="flex h-8 items-center gap-2.5 rounded-sm px-2 aria-selected:bg-accent aria-selected:text-accent-foreground pointer-coarse:h-11 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
                    onPointerMove={() => setChoice({ text, index: position })}
                    onClick={() => pick(suggestion)}
                  >
                    {suggestion.icon}
                    <span className="truncate">{suggestion.name}</span>
                    {suggestion.detail && (
                      <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                        {suggestion.detail}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">{empty}</p>
      )}
      <p
        role="status"
        className="mt-1 border-t px-2 pt-2 pb-1.5 text-xs text-muted-foreground empty:hidden"
      >
        {note}
      </p>
    </div>
  );
}
