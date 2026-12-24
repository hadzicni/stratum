import { changeTree, getNextPosition } from "@/db/pages";
import { pages } from "@/db/schema";
import { getLinkedPageIds } from "@/lib/editor/block-ids";
import type { NewPage } from "@/lib/markdown/new-pages";

/** Adds pages after those at the top level. */
export async function importPages(
  userId: string,
  newPages: NewPage[],
): Promise<void> {
  if (newPages.length === 0) {
    return;
  }
  await changeTree(userId, async (tx) => {
    const next = await getNextPosition(tx, userId, null);
    await tx.insert(pages).values(
      newPages.map(({ text, position, ...page }) => ({
        ...page,
        userId,
        position: page.parentId ? position : next + position,
        contentText: text,
        linkedPageIds: getLinkedPageIds(page.content),
      })),
    );
  });
}
