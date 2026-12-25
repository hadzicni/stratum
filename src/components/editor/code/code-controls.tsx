"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import { CheckIcon, CopyIcon } from "lucide-react";

import { LanguageItems } from "@/components/editor/code/language-items";
import {
  focusEditor,
  getFrame,
  toFrame,
  type Box,
} from "@/components/editor/position";
import { Menu, MenuContent } from "@/components/ui/menu";
import { getLanguageName } from "@/lib/editor/code/languages";
import { cn, isTouch } from "@/lib/utils";

const COPIED_MS = 1600;

/**
 * The language of the code under the pointer, or of the one with the cursor on touch
 * screens, which a click changes, and a button that copies the code.
 */
export function CodeControls({ editor }: { editor: Editor }) {
  const [spot, setSpot] = useState<{ pos: number; box: Box }>();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  function showAt(pos: number | undefined) {
    const element = pos === undefined ? null : editor.view.nodeDOM(pos);
    const isCode = element instanceof HTMLElement && element.matches("pre");
    if (pos !== spot?.pos || !isCode) {
      setCopied(false);
    }
    setSpot(
      pos !== undefined && isCode
        ? { pos, box: toFrame(editor, element.getBoundingClientRect()) }
        : undefined,
    );
  }

  const handlePointerMove = useEffectEvent((event: PointerEvent) => {
    if (event.pointerType === "touch" || open) {
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-code-controls]")) {
      return;
    }
    const element = target?.closest("pre");
    showAt(
      element && editor.view.dom.contains(element)
        ? editor.view.posAtDOM(element, 0) - 1
        : undefined,
    );
  });

  const handlePointerLeave = useEffectEvent(() => {
    if (!isTouch() && !open) {
      showAt(undefined);
    }
  });

  const handleTransaction = useEffectEvent(() => {
    if (!isTouch()) {
      if (spot) {
        showAt(spot.pos);
      }
    } else if (!open) {
      const { $from } = editor.state.selection;
      const isInCode = editor.isFocused && $from.parent.type.spec.code;
      showAt(isInCode ? $from.before() : undefined);
    }
  });

  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const frame = getFrame(editor);
    const onPointerMove = (event: PointerEvent) => handlePointerMove(event);
    const onPointerLeave = () => handlePointerLeave();
    const onTransaction = () => handleTransaction();
    frame.addEventListener("pointermove", onPointerMove);
    frame.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", onTransaction);
    editor.on("transaction", onTransaction);
    editor.on("blur", onTransaction);
    editor.on("focus", onTransaction);
    return () => {
      frame.removeEventListener("pointermove", onPointerMove);
      frame.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", onTransaction);
      editor.off("transaction", onTransaction);
      editor.off("blur", onTransaction);
      editor.off("focus", onTransaction);
    };
  }, [editor]);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), COPIED_MS);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  const code = spot && editor.state.doc.nodeAt(spot.pos);
  if (!spot || code?.type.name !== "codeBlock") {
    return null;
  }
  const { box } = spot;
  const frameWidth = getFrame(editor).clientWidth;

  return (
    <div
      data-code-controls=""
      className="absolute z-20 mt-[0.7rem] mr-2 flex items-center rounded-md bg-muted text-xs text-muted-foreground shadow-[-0.5rem_0_0.5rem_var(--muted),0.5rem_0_var(--muted)]"
      // Exactly over the name that is there without the pointer, see `globals.css`.
      style={{ top: box.top, right: frameWidth - box.right }}
      // Keeps the cursor in the text.
      onMouseDown={(event) => event.preventDefault()}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={copied ? "Copied" : "Copy code"}
        title="Copy code"
        className="grid size-7 place-items-center rounded-md transition-colors duration-quick hover:bg-foreground/8 hover:text-foreground pointer-coarse:-my-1 pointer-coarse:size-9"
        onClick={async () => {
          await navigator.clipboard.writeText(code.textContent);
          setCopied(true);
        }}
      >
        {[
          { Icon: CopyIcon, isShown: !copied },
          { Icon: CheckIcon, isShown: copied },
        ].map(({ Icon, isShown }, index) => (
          <Icon
            key={index}
            className={cn(
              "col-start-1 row-start-1 size-3.5 transition-[scale,opacity] duration-calm ease-settle",
              copied && "text-foreground",
              !isShown && "scale-50 opacity-0",
            )}
          />
        ))}
      </button>
      <button
        ref={trigger}
        type="button"
        tabIndex={-1}
        aria-label={`Language: ${getLanguageName(code.attrs.language) ?? "Plain text"}`}
        aria-expanded={open}
        className="flex h-7 items-center rounded-md px-2 transition-colors duration-quick hover:bg-foreground/8 hover:text-foreground aria-expanded:bg-foreground/8 aria-expanded:text-foreground pointer-coarse:-my-1 pointer-coarse:h-9"
        onClick={() => setOpen(true)}
      >
        {getLanguageName(code.attrs.language) ?? "Plain text"}
      </button>
      <Menu open={open} onOpenChange={setOpen}>
        <MenuContent
          anchor={trigger}
          align="end"
          className="max-h-[min(var(--available-height),22rem)]"
          finalFocus={() => {
            focusEditor(editor);
            return false;
          }}
        >
          <LanguageItems editor={editor} pos={spot.pos} />
        </MenuContent>
      </Menu>
    </div>
  );
}
