import { and, eq, isNull, max } from "drizzle-orm";

import { changeTree } from "@/db/pages";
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
    const [{ last }] = await tx
      .select({ last: max(pages.position) })
      .from(pages)
      .where(
        and(
          eq(pages.userId, userId),
          isNull(pages.parentId),
          isNull(pages.deletedAt),
        ),
      );
    await tx.insert(pages).values(
      newPages.map(({ text, position, ...page }) => ({
        ...page,
        userId,
        position: page.parentId ? position : (last ?? -1) + 1 + position,
        contentText: text,
        linkedPageIds: getLinkedPageIds(page.content),
      })),
    );
  });
}
