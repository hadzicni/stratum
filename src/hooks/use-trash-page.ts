import { restorePageAction, trashPageAction } from "@/app/page-actions";
import { useOfferUndo } from "@/components/shared/undo";
import type { Page } from "@/db/schema";
import { getPageTitle } from "@/lib/pages/page-tree";

/** Returns a function that moves a page to the trash, and offers to undo it. */
export function useTrashPage() {
  const offerUndo = useOfferUndo();

  return async (page: Pick<Page, "id" | "title">) => {
    offerUndo(null);
    await trashPageAction(page.id);
    offerUndo({
      message: `Moved "${getPageTitle(page)}" to the trash`,
      undo: () => restorePageAction(page.id),
    });
  };
}
