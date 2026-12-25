import {
  deleteTemplateAction,
  restoreTemplateAction,
  saveTemplateAction,
} from "@/app/page-actions";
import { useOfferUndo } from "@/components/shared/undo";
import type { Page } from "@/db/schema";
import { getPageTitle } from "@/lib/pages/page-tree";

/** Returns a function that saves a page as a template, and offers to undo it. */
export function useSaveTemplate() {
  const offerUndo = useOfferUndo();

  return async (page: Pick<Page, "id" | "title">) => {
    const title = getPageTitle(page);
    offerUndo(null);
    const saved = await saveTemplateAction(page.id);
    if (!saved) {
      offerUndo({ message: "An empty page cannot be a template" });
      return;
    }
    const { id, replacedId } = saved;
    offerUndo({
      message: replacedId
        ? `Updated the template "${title}"`
        : `Saved the template "${title}"`,
      async undo() {
        await deleteTemplateAction(id);
        if (replacedId) {
          await restoreTemplateAction(replacedId);
        }
      },
    });
  };
}
