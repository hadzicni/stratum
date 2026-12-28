import { useSyncExternalStore } from "react";

/** The words in each editor, since the text is not loaded anew while the user types. */
const counts = new Map<string, number>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Tells the rest of the page how many words the editor has, or that it is gone. */
export function announceLength(id: string, words: number | undefined): void {
  if (words === undefined) {
    counts.delete(id);
  } else {
    counts.set(id, words);
  }
  listeners.forEach((listener) => listener());
}

/** The words of a page, given the number that it was loaded with. */
export const useWordCount = (id: string, loaded: number): number =>
  useSyncExternalStore(
    subscribe,
    () => counts.get(id) ?? loaded,
    () => loaded,
  );
