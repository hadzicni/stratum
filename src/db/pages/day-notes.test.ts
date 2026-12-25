import type { JSONContent } from "@tiptap/core";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { getDb } from "@/db";
import { listDayNotes, openDayNote } from "@/db/pages/day-notes";
import { duplicatePage } from "@/db/pages/page-copies";
import { getPage } from "@/db/pages/page-queries";
import { savePageContent } from "@/db/pages/page-text";
import { restorePage, trashPage } from "@/db/pages/page-trash";
import { user } from "@/db/schema";

const DAY = "2026-12-24";
const WEEK = { from: "2026-12-21", to: "2026-12-27" };

let userId: string;
let otherUserId: string;

const write = (id: string, block: JSONContent, text = "") =>
  savePageContent(userId, id, {
    baseRevision: 0,
    content: { type: "doc", content: [block] },
    text,
  });

beforeEach(async () => {
  await getDb().delete(user);
  const users = await getDb()
    .insert(user)
    .values([
      { firstName: "User", lastName: "Name", email: "user@example.com" },
      { firstName: "Other", lastName: "Name", email: "other@example.com" },
    ])
    .returning({ id: user.id });
  [userId, otherUserId] = users.map(({ id }) => id);
});

afterAll(async () => {
  await getDb().$client.end();
});

describe("openDayNote", () => {
  it("creates one page for each day and user", async () => {
    const first = await openDayNote(userId, DAY);
    expect(first.created).toBe(true);
    expect(await openDayNote(userId, DAY)).toEqual({
      id: first.id,
      created: false,
    });
    expect((await openDayNote(otherUserId, DAY)).id).not.toBe(first.id);
    expect(await getPage(userId, first.id)).toMatchObject({
      day: DAY,
      title: "24 December 2026",
    });
  });

  it("does not create two at the same time", async () => {
    const [a, b] = await Promise.all([
      openDayNote(userId, DAY),
      openDayNote(userId, DAY),
    ]);
    expect(a.id).toBe(b.id);
  });

  it("starts again when the page is in the trash", async () => {
    const first = await openDayNote(userId, DAY);
    await trashPage(userId, first.id);
    const second = await openDayNote(userId, DAY);
    expect(second.created).toBe(true);
    await restorePage(userId, first.id);
    expect(await getPage(userId, first.id)).toMatchObject({
      day: null,
      deletedAt: null,
    });
  });

  it("is still the page of its day after it was restored", async () => {
    const { id } = await openDayNote(userId, DAY);
    await trashPage(userId, id);
    await restorePage(userId, id);
    expect(await openDayNote(userId, DAY)).toEqual({ id, created: false });
  });

  it("leaves the day to the original when it is duplicated", async () => {
    const { id } = await openDayNote(userId, DAY);
    const copy = (await duplicatePage(userId, id, DAY))!;
    expect(await getPage(userId, copy)).toMatchObject({ day: null });
  });
});

describe("listDayNotes", () => {
  it("lists those with something on them", async () => {
    const { id } = await openDayNote(userId, DAY);
    expect(await listDayNotes(userId, WEEK)).toEqual([]);
    await write(id, { type: "paragraph" });
    expect(await listDayNotes(userId, WEEK)).toEqual([]);

    const { id: divided } = await openDayNote(userId, "2026-12-25");
    await write(divided, { type: "horizontalRule" });
    const { id: written } = await openDayNote(userId, "2026-12-26");
    await write(written, { type: "paragraph" }, "Snow");
    const notes = await listDayNotes(userId, WEEK);
    expect(notes.toSorted((a, b) => a.day.localeCompare(b.day))).toEqual([
      { id: divided, day: "2026-12-25", excerpt: "" },
      { id: written, day: "2026-12-26", excerpt: "Snow" },
    ]);
  });

  it("leaves out other weeks, other users and the trash", async () => {
    const { id } = await openDayNote(userId, DAY);
    await write(id, { type: "paragraph" }, "Snow");
    expect(await listDayNotes(otherUserId, WEEK)).toEqual([]);
    expect(
      await listDayNotes(userId, { from: "2026-12-25", to: "2026-12-31" }),
    ).toEqual([]);
    await trashPage(userId, id);
    expect(await listDayNotes(userId, WEEK)).toEqual([]);
  });
});
