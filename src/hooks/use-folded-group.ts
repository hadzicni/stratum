import { useCallback, useSyncExternalStore } from "react";

import { FOLDED_GROUPS_KEY } from "@/lib/settings";
import { createStoredIds, parseIds } from "@/lib/stored-ids";

/**
 * What the user can fold. `globals.css` has each of them too. "Projects" are those in the
 * sidebar, and "Completed projects" those in the view of all of them.
 */
export const FOLDING_GROUPS = [
  "Projects",
  "Favorites",
  "Pages",
  "Lists",
  "Completed projects",
] as const;
export type FoldingGroup = (typeof FOLDING_GROUPS)[number];

const store = createStoredIds(FOLDED_GROUPS_KEY);

const subscribeToNothing = () => () => {};

/** Remembers in this browser whether a group is folded. */
export function useFoldedGroup(group: FoldingGroup) {
  const stored = useSyncExternalStore(store.subscribe, store.read, () => "");
  const isServer = useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );
  const setFolded = useCallback(
    (folded: boolean) => {
      const others = parseIds(store.read()).filter((other) => other !== group);
      store.write(folded ? [...others, group] : others);
    },
    [group],
  );
  return {
    folded: parseIds(stored).includes(group),
    setFolded,
    /**
     * For `data-group` around it. The server does not know what is folded, so what it sends
     * is open, and only looks folded until this takes over.
     */
    sentGroup: isServer ? group : undefined,
  };
}
