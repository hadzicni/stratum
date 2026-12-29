import { useLayoutEffect } from "react";

const counts = new Map<string, number>();

/**
 * Marks `<html>` with an attribute while something is true, for the styles of what is
 * elsewhere in the page. Unlike with `:has()`, the browser does not have to look for it.
 */
export function useRootMark(
  name: "selecting" | "shaded" | "entering",
  active: boolean,
) {
  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    const { dataset } = document.documentElement;
    counts.set(name, (counts.get(name) ?? 0) + 1);
    dataset[name] = "";
    return () => {
      const left = counts.get(name)! - 1;
      counts.set(name, left);
      if (left === 0) {
        delete dataset[name];
      }
    };
  }, [name, active]);
}
