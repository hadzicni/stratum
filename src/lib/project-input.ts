import { parseDueDate } from "@/lib/due-date";
import { parseText } from "@/lib/task-input";

export const MAX_PROJECT_NAME_LENGTH = 100;

export type ProjectInput = {
  name: string;
  startDate: string | null;
  endDate: string | null;
};

/** Validates the fields of a project sent by a client. */
export function parseProject(input: unknown): ProjectInput | { error: string } {
  const { name, startDate, endDate } = Object(input);
  const result = parseText(name, MAX_PROJECT_NAME_LENGTH, "Enter a name.");
  if ("error" in result) {
    return result;
  }
  const start = parseDueDate(startDate);
  const end = parseDueDate(endDate);
  if ((!start && startDate !== null) || (!end && endDate !== null)) {
    return { error: "Enter valid dates." };
  }
  if (start && end && end < start) {
    return { error: "The end is before the start." };
  }
  // A title of a page has only one line.
  return {
    name: result.text.replace(/\s+/g, " "),
    startDate: start,
    endDate: end,
  };
}
