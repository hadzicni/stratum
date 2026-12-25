import { useEffect, useEffectEvent, useState } from "react";

const hasFiles = ({ dataTransfer }: DragEvent) =>
  dataTransfer?.types.includes("Files") ?? false;

/**
 * Takes files that are dropped anywhere in the window, since the browser would open
 * those that miss their place. Returns whether some are held above it.
 */
export function useFileDrop({
  onOver,
  onDrop,
}: {
  onOver?: (event: DragEvent) => void;
  onDrop: (event: DragEvent) => void;
}): boolean {
  const [held, setHeld] = useState(false);
  const handleOver = useEffectEvent((event: DragEvent) => onOver?.(event));
  const handleDrop = useEffectEvent(onDrop);

  useEffect(() => {
    const listeners = new AbortController();
    // Before anything in the page, such as an editor, which would take them too.
    const options = { signal: listeners.signal, capture: true };
    window.addEventListener(
      "dragover",
      (event) => {
        if (hasFiles(event)) {
          event.preventDefault();
          event.stopPropagation();
          event.dataTransfer!.dropEffect = "copy";
          setHeld(true);
          handleOver(event);
        }
      },
      options,
    );
    window.addEventListener(
      "dragleave",
      // Only leaving the window has nothing that comes next.
      (event) => {
        if (!event.relatedTarget) {
          setHeld(false);
        }
      },
      options,
    );
    window.addEventListener(
      "drop",
      (event) => {
        if (hasFiles(event)) {
          event.preventDefault();
          event.stopPropagation();
          setHeld(false);
          handleDrop(event);
        }
      },
      options,
    );
    return () => {
      listeners.abort();
      setHeld(false);
    };
  }, []);

  return held;
}
