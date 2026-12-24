import { useEffect, useEffectEvent } from "react";

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest(
      // A select finds its options by their first letters.
      "input:not([type=checkbox]), textarea, [role=combobox], [role=listbox]",
    ) !== null);

/** Calls `onPress` when the key is pressed outside of text fields. */
export function useShortcut(key: string, onPress: () => void) {
  const handlePress = useEffectEvent(onPress);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key === key &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditable(event.target)
      ) {
        event.preventDefault();
        handlePress();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [key]);
}
