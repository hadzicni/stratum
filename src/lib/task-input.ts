export const MAX_TITLE_LENGTH = 200;

type TitleResult = { title: string } | { error: string };

export function parseTitle(value: unknown): TitleResult {
  const title = typeof value === "string" ? value.trim() : "";
  if (!title) {
    return { error: "Enter a task." };
  }
  // Counts code points, like char_length in PostgreSQL.
  if ([...title].length > MAX_TITLE_LENGTH) {
    return { error: `Use at most ${MAX_TITLE_LENGTH} characters.` };
  }
  if (title.includes("\0")) {
    return { error: "The task contains invalid characters." };
  }
  return { title };
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isTaskId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}
