"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditorState, type Editor } from "@tiptap/react";

import { useOutlineSlot } from "@/components/pages/page-layout";
import {
  getCurrentHeading,
  getOutline,
  MIN_HEADINGS,
} from "@/lib/editor/outline";
import { prefersLessMotion } from "@/lib/motion/motion";
import { cn } from "@/lib/utils";

/** How far down the window a heading is when its part counts as being read. */
const READING_LINE_PX = 140;

/** The headings that a toggle does not hide. */
const getHeadings = (editor: Editor) =>
  [...editor.view.dom.querySelectorAll<HTMLElement>("[data-heading]")].filter(
    (heading) => heading.checkVisibility(),
  );

/** Scrolls to a heading, counted like the entries of the outline. */
export const scrollToHeading = (editor: Editor, index: number) =>
  getHeadings(editor)[index]?.scrollIntoView({
    behavior: prefersLessMotion() ? "auto" : "smooth",
    block: "start",
  });

const STRIPS = ["w-4", "w-2.5", "w-1.5"];

/** The strip of a heading, which is shorter for one of a lower level. */
export const HeadingStrip = ({
  level,
  className,
}: {
  level: number;
  className?: string;
}) => (
  <span aria-hidden="true" className="flex h-[1lh] w-4 shrink-0 items-center">
    <span
      className={cn(
        "h-0.5 rounded-full bg-foreground/25 transition-[width,background-color] duration-calm ease-settle group-hover/entry:bg-foreground/60",
        STRIPS[level - 1],
        className,
      )}
    />
  </span>
);

/** The headings of a long page, in the column next to it. Each has a strip. */
export function PageOutline({ editor }: { editor: Editor }) {
  const entries = useEditorState({
    editor,
    selector: ({ editor }) => getOutline(editor.state.doc),
  });
  const [current, setCurrent] = useState(-1);
  // The heading that was clicked stays current until the user scrolls on, also if
  // the page is too short to bring it up.
  const picked = useRef<number>(undefined);
  const slot = useOutlineSlot();
  const shown = entries.length >= MIN_HEADINGS;

  useEffect(() => {
    if (!shown) {
      return;
    }
    let frame = 0;
    function update() {
      frame = 0;
      if (editor.isDestroyed) {
        return;
      }
      const { scrollHeight, clientHeight, scrollTop } =
        document.documentElement;
      setCurrent(
        picked.current ??
          getCurrentHeading(
            getHeadings(editor).map(
              (heading) => heading.getBoundingClientRect().top,
            ),
            READING_LINE_PX,
            scrollTop > 0 && scrollTop + clientHeight >= scrollHeight - 2,
          ),
      );
    }
    const schedule = () => (frame ||= requestAnimationFrame(update));
    const release = () => (picked.current = undefined);
    schedule();
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    window.addEventListener("scroll", schedule, options);
    window.addEventListener("resize", schedule, options);
    for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) {
      window.addEventListener(type, release, options);
    }
    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
    };
  }, [editor, shown, entries]);

  if (!shown || !slot) {
    return null;
  }
  return createPortal(
    <nav aria-label="On this page" className="animate-in fade-in">
      <h2 className="mb-1 text-sm font-medium">On this page</h2>
      <ul className="text-sm">
        {entries.map(({ level, text }, index) => (
          <li key={index}>
            <button
              type="button"
              aria-current={index === current ? "location" : undefined}
              className="group/entry flex w-full items-start gap-2.5 rounded-sm py-1 text-left text-muted-foreground transition-colors duration-calm hover:text-foreground aria-[current]:text-foreground"
              onClick={() => {
                picked.current = index;
                setCurrent(index);
                scrollToHeading(editor, index);
              }}
            >
              <HeadingStrip
                level={level}
                className="group-aria-[current]/entry:w-4 group-aria-[current]/entry:bg-foreground"
              />
              <span className="line-clamp-2 min-w-0 wrap-anywhere">
                {text || "Heading"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>,
    slot,
  );
}
