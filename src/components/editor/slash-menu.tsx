"use client";

import { useEffect, useEffectEvent, useId, useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";

import { clampLeft, toFrame } from "@/components/editor/position";
import { popupClass } from "@/components/ui/menu";
import { findBlockTypes, type BlockType } from "@/lib/editor/block-types";
import { getSlashQuery } from "@/lib/editor/slash-menu";
import { cn } from "@/lib/utils";

const WIDTH = 256;
const MAX_HEIGHT = 480;
/** With less room than this below the line, the menu may open above it. */
const MIN_HEIGHT = 280;
const EDGE = 12;

/** Offers blocks while the user types a "/" and the start of a name. */
export function SlashMenu({ editor }: { editor: Editor }) {
  const id = useId();
  const state = useEditorState({
    editor,
    selector: ({ editor }) => {
      const query = getSlashQuery(editor.state);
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
        left: clampLeft(editor, left, WIDTH),
        top,
        bottom,
        above,
        maxHeight: Math.min(MAX_HEIGHT, above ? roomAbove : roomBelow),
      };
    },
  });
  const text = state?.query.text ?? "";
  const types = state ? findBlockTypes(text) : [];
  const groups = text
    ? [["Found", types] as const]
    : [...Map.groupBy(types, ({ group }) => group)];
  // The choice starts at the top again whenever the text changes.
  const [choice, setChoice] = useState({ text, index: 0 });
  const index = choice.text === text ? choice.index : 0;
  const open = state !== null;

  function insert(type: BlockType) {
    if (state) {
      const { from, to } = state.query;
      type.apply(editor.chain().focus().deleteRange({ from, to })).run();
    }
  }

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === "Escape") {
      return editor.commands.closeSlashMenu();
    }
    if (types.length === 0 || event.isComposing) {
      return false;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const step = event.key === "ArrowDown" ? 1 : -1;
      setChoice({ text, index: (index + step + types.length) % types.length });
      return true;
    }
    if (event.key === "Enter" || event.key === "Tab") {
      insert(types[index]);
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
  const activeId = open && types.length > 0 ? `${id}-${types[index].id}` : null;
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
        width: WIDTH,
        maxHeight: state.maxHeight,
        left: state.left,
        top: state.above ? state.top - 6 : state.bottom + 6,
      }}
      // Keeps the cursor in the text.
      onMouseDown={(event) => event.preventDefault()}
    >
      {types.length > 0 ? (
        <div role="listbox" id={id} aria-label="Blocks">
          {groups.map(([group, members]) => (
            <div key={group} role="group" aria-label={group}>
              {/* A search shows few blocks, the best match first. */}
              {!text && (
                <p
                  aria-hidden="true"
                  className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground"
                >
                  {group}
                </p>
              )}
              {members.map((type) => {
                const { name, icon: Icon, shortcut } = type;
                const position = types.indexOf(type);
                return (
                  <div
                    key={type.id}
                    id={`${id}-${type.id}`}
                    role="option"
                    aria-selected={position === index}
                    className="flex h-8 cursor-default items-center gap-2.5 rounded-sm px-2 aria-selected:bg-accent aria-selected:text-accent-foreground pointer-coarse:h-11"
                    onPointerMove={() => setChoice({ text, index: position })}
                    onClick={() => insert(type)}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    {name}
                    {shortcut && (
                      <kbd className="ml-auto font-sans text-xs text-muted-foreground pointer-coarse:hidden">
                        {shortcut}
                      </kbd>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">
          No block found.
        </p>
      )}
    </div>
  );
}
