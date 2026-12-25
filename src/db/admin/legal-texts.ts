import type { JSONContent } from "@tiptap/core";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { logAdminAction } from "@/db/admin/admin-log";
import { legalTexts } from "@/db/schema";
import { isLegalKind, type LegalKind } from "@/lib/legal/legal";

export async function getLegalText(
  kind: LegalKind,
): Promise<{ content: JSONContent; publishedAt: Date } | undefined> {
  const [found] = await getDb()
    .select({
      content: legalTexts.content,
      publishedAt: legalTexts.publishedAt,
    })
    .from(legalTexts)
    .where(eq(legalTexts.kind, kind));
  return found;
}

/** Says which texts there are, and since when. */
export async function listLegalTexts(): Promise<Map<LegalKind, Date>> {
  const rows = await getDb()
    .select({ kind: legalTexts.kind, publishedAt: legalTexts.publishedAt })
    .from(legalTexts);
  return new Map(
    rows.flatMap(({ kind, publishedAt }) =>
      isLegalKind(kind) ? [[kind, publishedAt] as const] : [],
    ),
  );
}

/** Publishes a text for everyone, or takes it away without one. */
export async function saveLegalText(
  adminId: string,
  kind: LegalKind,
  content: JSONContent | null,
): Promise<void> {
  await getDb().transaction(async (tx) => {
    if (content) {
      const row = { content, publishedAt: new Date() };
      await tx
        .insert(legalTexts)
        .values({ kind, ...row })
        .onConflictDoUpdate({ target: legalTexts.kind, set: row });
    } else {
      await tx.delete(legalTexts).where(eq(legalTexts.kind, kind));
    }
    await logAdminAction(tx, {
      action: `${kind}-${content ? "published" : "removed"}`,
      adminId,
    });
  });
}
