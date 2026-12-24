import { useEffect, useEffectEvent } from "react";

const usesKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest(
      // A select and a menu find their items by their first letters.
      "input:not([type=checkbox]), textarea, [role=combobox], [role=listbox], [role=menu], [role=dialog], [role=alertdialog]",
    ) !== null);

/** Calls `onPress` when the key is pressed outside of text fields, menus and dialogs. */
export function useShortcut(key: string, onPress: () => void) {
  const handlePress = useEffectEvent(onPress);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === key &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !usesKeys(event.target)
      ) {
        event.preventDefault();
        handlePress();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [key]);
}
