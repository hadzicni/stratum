import { afterAll, beforeEach, expect, it } from "vitest";

import { listAdminLog } from "@/db/admin/admin-log";
import {
  getLegalText,
  listLegalTexts,
  saveLegalText,
} from "@/db/admin/legal-texts";
import { getDb } from "@/db/index";
import { adminLog, legalTexts, user } from "@/db/schema";

const toContent = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

let admin: string;

beforeEach(async () => {
  await getDb().delete(legalTexts);
  await getDb().delete(adminLog);
  await getDb().delete(user);
  [{ id: admin }] = await getDb()
    .insert(user)
    .values({ firstName: "Ada", lastName: "Test", email: "ada@example.com" })
    .returning({ id: user.id });
});

afterAll(async () => {
  await getDb().delete(legalTexts);
  await getDb().delete(adminLog);
  await getDb().$client.end();
});

it("publishes a text, replaces it and takes it away", async () => {
  expect(await getLegalText("privacy")).toBeUndefined();
  await saveLegalText(admin, "privacy", toContent("First"));
  await saveLegalText(admin, "privacy", toContent("Second"));
  expect((await getLegalText("privacy"))?.content).toEqual(toContent("Second"));
  expect([...(await listLegalTexts()).keys()]).toEqual(["privacy"]);

  await saveLegalText(admin, "privacy", null);
  expect((await listLegalTexts()).size).toBe(0);
  expect((await listAdminLog()).entries.map(({ action }) => action)).toEqual([
    "privacy-removed",
    "privacy-published",
    "privacy-published",
  ]);
});
