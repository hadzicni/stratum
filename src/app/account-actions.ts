"use server";

import { refresh } from "next/cache";

import {
  renameUser,
  saveBirthDate,
  saveSeenRelease,
  signOutDevice,
  signOutOtherDevices,
} from "@/db/account";
import { deletePicture, savePicture } from "@/db/picture";
import { parseBirthDate } from "@/lib/birth-date";
import { isPicture, MAX_PICTURE_BYTES } from "@/lib/picture";
import { version } from "@/lib/repository";
import { getToday } from "@/lib/request-date";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";
import { parseUserName } from "@/lib/user-name";

export async function renameUserAction(
  first: string,
  last: string,
): Promise<void> {
  const user = await requireUser();
  const firstName = parseUserName(first);
  const lastName = parseUserName(last);
  if (!firstName || !lastName) {
    throw new Error("Invalid name.");
  }
  await renameUser(user.id, { firstName, lastName });
  refresh();
}

/** Changes the date of birth of the user, or removes it if there is none. */
export async function saveBirthDateAction(date: string | null): Promise<void> {
  const user = await requireUser();
  const { today } = await getToday();
  const parsed = parseBirthDate(date, today);
  if (date !== null && !parsed) {
    throw new Error("Invalid date of birth.");
  }
  await saveBirthDate(user.id, parsed);
  refresh();
}

/** Replaces the picture of the user, or removes it if there is none. */
export async function savePictureAction(picture: Blob | null): Promise<void> {
  const user = await requireUser();
  if (picture === null) {
    await deletePicture(user.id);
  } else {
    if (!(picture instanceof Blob) || picture.size > MAX_PICTURE_BYTES) {
      throw new Error("Invalid picture.");
    }
    const bytes = new Uint8Array(await picture.arrayBuffer());
    if (!isPicture(bytes)) {
      throw new Error("Invalid picture.");
    }
    await savePicture(user.id, bytes);
  }
  refresh();
}

/** Remembers that the user has seen what is new in the running version. */
export async function saveSeenReleaseAction(): Promise<void> {
  const user = await requireUser();
  await saveSeenRelease(user.id, version);
}

/** Ends the session of another device, or of all others if none is given. */
export async function signOutDeviceAction(id?: string): Promise<void> {
  const user = await requireUser();
  if (id === undefined) {
    await signOutOtherDevices(user.id, user.sessionId);
  } else if (isId(id) && id !== user.sessionId) {
    await signOutDevice(user.id, id);
  } else {
    throw new Error("Invalid session ID.");
  }
  refresh();
}
