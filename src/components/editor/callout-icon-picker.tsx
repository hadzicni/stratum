"use client";

import { useEffect, useState } from "react";
import type { Editor } from "@tiptap/core";

import { IconPicker } from "@/components/shared/icon-picker";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { CALLOUT_ICON } from "@/lib/editor/extensions";

/** Lets the user change the icon of a callout by clicking on it. */
export function CalloutIconPicker({ editor }: { editor: Editor }) {
  const [button, setButton] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (editor.isDestroyed) {
      return;
    }
    const { dom } = editor.view;
    function handleClick({ target }: MouseEvent) {
      const icon = (target as Element).closest<HTMLElement>(
        "[data-callout-icon]",
      );
      if (icon) {
        setButton(icon);
        setOpen(true);
      }
    }
    dom.addEventListener("click", handleClick);
    return () => dom.removeEventListener("click", handleClick);
  }, [editor]);

  function setIcon(icon: string) {
    setOpen(false);
    const callout = button?.closest("[data-callout]");
    if (callout) {
      // The position before the first block in the box, so one after the box.
      const pos = editor.view.posAtDOM(
        callout.querySelector("[data-callout-content]")!,
        0,
      );
      editor
        .chain()
        .focus()
        .command(({ tr }) => {
          const { doc } = tr;
          const start = doc.resolve(pos);
          for (let { depth } = start; depth > 0; depth -= 1) {
            if (start.node(depth).type.name === "callout") {
              tr.setNodeAttribute(start.before(depth), "icon", icon);
              return true;
            }
          }
          return false;
        })
        .run();
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverContent label="Choose an icon" anchor={button} finalFocus={false}>
        <IconPicker
          current={
            button?.closest<HTMLElement>("[data-callout]")?.dataset.icon ?? null
          }
          onSelect={(icon) => setIcon(icon ?? CALLOUT_ICON)}
        />
      </PopoverContent>
    </Popover>
  );
}
