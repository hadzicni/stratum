import { useCallback, useSyncExternalStore } from "react";

import { createStoredIds, parseIds } from "@/lib/stored-ids";

const store = createStoredIds("folded-groups");

/** The projects have no heading of their own, only the link to all of them. */
export const PROJECTS_GROUP = "Projects";

/** Remembers in this browser whether a group of the sidebar is folded. */
export function useFoldedGroup(title: string) {
  const stored = useSyncExternalStore(store.subscribe, store.read, () => "");
  const setFolded = useCallback(
    (folded: boolean) => {
      const others = parseIds(store.read()).filter((other) => other !== title);
      store.write(folded ? [...others, title] : others);
    },
    [title],
  );
  return [parseIds(stored).includes(title), setFolded] as const;
}
