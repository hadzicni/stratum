import { parseText, type TextResult } from "@/lib/tasks/task-input";

export const MAX_PAGE_TITLE_LENGTH = 200;

/** Puts a title on one line without spaces around it. */
export const normalizeTitle = (title: string) =>
  title.replace(/\s+/g, " ").trim();

/** Validates the title of a page, which may be empty. */
export function parsePageTitle(value: unknown): TextResult {
  return parseText(
    typeof value === "string" ? normalizeTitle(value) : value,
    MAX_PAGE_TITLE_LENGTH,
  );
}
