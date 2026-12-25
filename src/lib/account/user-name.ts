export const MAX_USER_NAME_LENGTH = 100;

/** Returns a first or last name on one line, or null if there is none or it is too long. */
export function parseUserName(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const name = value.replace(/[\s\0]+/g, " ").trim();
  return name && name.length <= MAX_USER_NAME_LENGTH ? name : null;
}

/** The letter that stands for a user. */
export const getInitial = (name: string) =>
  [...name.trim()][0]?.toUpperCase() ?? "";
