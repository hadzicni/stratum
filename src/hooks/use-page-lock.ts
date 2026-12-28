import { setPageLockedAction } from "@/actions/pages";
import type { Page } from "@/db/schema";
import { useServerChange } from "@/hooks/use-server-change";
import { settleSaves } from "@/lib/pages/save-page";

/** Returns a function that locks or unlocks the page that is open. */
export function usePageLock({ id, isLocked }: Pick<Page, "id" | "isLocked">) {
  const [, startChange] = useServerChange();

  return () =>
    startChange(async () => {
      // The text leaves the editor, so it has to be stored first.
      if (isLocked || (await settleSaves())) {
        await setPageLockedAction(id, !isLocked);
      }
    });
}
