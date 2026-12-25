import { formatMoment } from "@/lib/dates/due-date";

export type History = {
  createdAt: Date;
  editedAt: Date;
  completedAt?: Date | null;
};

/**
 * Says when something was created, edited and completed. An edit that was the creation or
 * the completion itself is left out.
 */
export function describeHistory(
  { createdAt, editedAt, completedAt }: History,
  today: string,
  timeZone: string,
): string[] {
  const created = formatMoment(createdAt, today, timeZone);
  const edited = formatMoment(editedAt, today, timeZone);
  const completed = completedAt && formatMoment(completedAt, today, timeZone);
  return [
    `Created ${created}`,
    ...(edited === created || edited === completed ? [] : [`Edited ${edited}`]),
    ...(completed ? [`Completed ${completed}`] : []),
  ];
}
