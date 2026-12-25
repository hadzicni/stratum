import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const MENU = "[aria-haspopup=menu]";

/** The rows that can have the focus. A copy that only fades out is inert. */
const findRows = (selector = "[data-task-row]") =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter(
    (row) => row.checkVisibility() && !row.closest("[inert]"),
  );

/**
 * Gives the focus to the same task somewhere else, or to the next one, when a row that
 * has it leaves. Otherwise the keyboard would start at the top of the page again.
 * Returns what to call before the menu changes the task, since its button cannot keep
 * the focus while the row is busy.
 */
export function useKeptFocus(
  row: RefObject<HTMLElement | null>,
  busy: boolean,
) {
  const changing = useRef(false);

  // The button gets it back if the task is still in its row.
  useEffect(() => {
    if (!busy && changing.current) {
      changing.current = false;
      if (document.activeElement === document.body) {
        row.current?.querySelector<HTMLElement>(MENU)?.focus();
      }
    }
  }, [row, busy]);

  useLayoutEffect(() => {
    const element = row.current!;
    // The menu has given the focus back, so the row still has it.
    const handleFocus = () => {
      changing.current = false;
    };
    element.addEventListener("focusin", handleFocus);
    return () => {
      element.removeEventListener("focusin", handleFocus);
      const focused = element.contains(document.activeElement)
        ? document.activeElement!
        : undefined;
      if (!focused && !changing.current) {
        return;
      }
      const part =
        changing.current || focused?.matches(MENU)
          ? MENU
          : focused?.matches("[role=checkbox]")
            ? "[role=checkbox]"
            : "[role=button]";
      const rows = findRows();
      const index = rows.indexOf(element);
      const near = [
        ...rows.slice(index + 1),
        ...rows.slice(0, Math.max(index, 0)).reverse(),
      ];
      requestAnimationFrame(() => {
        // It is still there if Next.js only hides the view.
        if (element.isConnected || document.activeElement !== document.body) {
          return;
        }
        const [same] = findRows(`[data-task-id="${element.dataset.taskId}"]`);
        (same ?? near.find((row) => row.isConnected))
          ?.querySelector<HTMLElement>(part)
          ?.focus({ preventScroll: true });
      });
    };
  }, [row]);

  return () => {
    changing.current = true;
  };
}
