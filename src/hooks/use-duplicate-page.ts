import { useRouter } from "next/navigation";

import { duplicatePageAction, trashPageAction } from "@/app/page-actions";
import { useOfferUndo } from "@/components/shared/undo";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import type { Page } from "@/db/schema";
import { getPageTitle } from "@/lib/pages/page-tree";

/** Returns a function that copies a page, opens the copy and offers to undo it. */
export function useDuplicatePage() {
  const router = useRouter();
  const offerUndo = useOfferUndo();

  return async (page: Pick<Page, "id" | "title">) => {
    offerUndo(null);
    const { id } = await duplicatePageAction(page.id);
    if (id) {
      router.push(`/pages/${id}`, { transitionTypes: [VIEW_CHANGE] });
      offerUndo({
        message: `Duplicated "${getPageTitle(page)}"`,
        async undo() {
          // It may have been changed already, so it is not lost.
          await trashPageAction(id);
          router.push(`/pages/${page.id}`, { transitionTypes: [VIEW_CHANGE] });
        },
      });
    }
  };
}
