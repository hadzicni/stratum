import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";

import {
  deletePicture,
  getPicture,
  getPictureId,
  savePicture,
} from "@/db/account/picture";
import { getDb } from "@/db/index";
import { user, userPictures } from "@/db/schema";
import { MAX_PICTURE_BYTES } from "@/lib/account/picture";

const FIRST = new Uint8Array([0xff, 0xd8, 0xff, 1]);
const SECOND = new Uint8Array([0xff, 0xd8, 0xff, 2]);

let userId: string;
let otherUserId: string;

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

const read = async (owner: string, id?: string) => {
  const picture = await getPicture(owner, id);
  return picture && new Uint8Array(picture);
};

it("gives each picture a new ID", async () => {
  expect(await getPictureId(userId)).toBeNull();
  expect(await read(userId)).toBeNull();

  await savePicture(userId, FIRST);
  const firstId = (await getPictureId(userId))!;
  expect(await read(userId, firstId)).toEqual(FIRST);

  await savePicture(userId, SECOND);
  const secondId = (await getPictureId(userId))!;
  expect(secondId).not.toBe(firstId);
  expect(await read(userId, firstId)).toBeNull();
  expect(await read(userId, secondId)).toEqual(SECOND);
  expect(await read(userId)).toEqual(SECOND);
});

it("keeps users apart", async () => {
  await savePicture(userId, FIRST);
  await savePicture(otherUserId, SECOND);
  const id = (await getPictureId(userId))!;
  expect(await read(otherUserId, id)).toBeNull();

  await deletePicture(otherUserId);
  expect(await getPictureId(otherUserId)).toBeNull();
  expect(await read(userId, id)).toEqual(FIRST);
});

it("refuses one that is too large", async () => {
  await savePicture(userId, new Uint8Array(MAX_PICTURE_BYTES));
  await expect(
    savePicture(userId, new Uint8Array(MAX_PICTURE_BYTES + 1)),
  ).rejects.toThrow();
});

it("goes with its user", async () => {
  await savePicture(userId, FIRST);
  await getDb().delete(user).where(eq(user.id, userId));
  expect(await getDb().$count(userPictures)).toBe(0);
});
