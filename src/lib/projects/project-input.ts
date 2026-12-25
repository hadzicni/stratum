import { parseDueDate } from "@/lib/dates/due-date";
import { findPageIcon } from "@/lib/pages/page-icons";
import { parseText } from "@/lib/tasks/task-input";

export const MAX_PROJECT_NAME_LENGTH = 100;

export type ProjectInput = {
  name: string;
  icon: string | null;
  startDate: string | null;
  endDate: string | null;
};

/** Validates the fields of a project sent by a client. */
export function parseProject(input: unknown): ProjectInput | { error: string } {
  const { name, icon, startDate, endDate } = Object(input);
  const result = parseText(name, MAX_PROJECT_NAME_LENGTH, "Enter a name.");
  if ("error" in result) {
    return result;
  }
  if (icon !== null && !findPageIcon(icon)) {
    return { error: "Choose another icon." };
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
    icon,
    startDate: start,
    endDate: end,
  };
}
