import { useState, type MouseEvent } from "react";

/**
 * Lets the menu of something also open at the pointer, with the right button of the mouse.
 * The one of the browser is still there with Shift. A finger that rests drags instead.
 */
export function useContextMenu() {
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState<{ x: number; y: number }>();

  return {
    /** For the menu. */
    menu: {
      open,
      onOpenChange(open: boolean) {
        setOpen(open);
        if (open) {
          // With its button.
          setPoint(undefined);
        }
      },
    },
    /** For its content, or missing to open it at its button. */
    anchor: point && {
      getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0),
    },
    /** For what the menu belongs to. */
    onContextMenu(event: MouseEvent<HTMLElement>) {
      const target = event.target as Element;
      const { pointerType } = event.nativeEvent as PointerEvent;
      if (
        event.shiftKey ||
        pointerType === "touch" ||
        // Clicks in the menu and its dialogs also arrive here.
        !event.currentTarget.contains(target)
      ) {
        return;
      }
      event.preventDefault();
      setPoint({ x: event.clientX, y: event.clientY });
      setOpen(true);
    },
  };
}
