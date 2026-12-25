import type { PageVersion } from "@/db/pages/page-versions";
import { toDateString } from "@/lib/dates/today";

/** How long someone writes until the text is kept again. */
export const KEEP_EVERY_MINUTES = 10;
/** Until then, all versions stay. After that, only the last one of each day does. */
export const KEEP_ALL_DAYS = 7;
export const KEEP_DAYS = 30;

const MIN_LOSS = 200;

/** Whether so much text is gone that it may have been a mistake. */
export const isLargeLoss = (before: string, after: string): boolean =>
  before.length - after.length >= MIN_LOSS && after.length < before.length / 2;

export const countWords = (text: string): number =>
  text.split(/\s+/).filter(Boolean).length;

/** Such as "1 word", "1,240 words" or "No words". */
export const describeWords = (count: number): string =>
  count === 0
    ? "No words"
    : `${count.toLocaleString("en-US")} ${count === 1 ? "word" : "words"}`;

export const getVersionsHref = (pageId: string, versionId?: string) =>
  `/pages/${pageId}/versions${versionId ? (`?version=${versionId}` as const) : ""}` as const;

/** Puts versions together by the day they are from, in the order they have. */
export const groupVersions = <T extends Pick<PageVersion, "editedAt">>(
  versions: T[],
  timeZone: string,
): [date: string, versions: T[]][] => [
  ...Map.groupBy(versions, ({ editedAt }) => toDateString(editedAt, timeZone)),
];
