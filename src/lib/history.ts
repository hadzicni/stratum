import { formatMoment } from "@/lib/dates/due-date";
import type { Clock } from "@/lib/dates/today";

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
  clock: Clock,
): string[] {
  const created = formatMoment(createdAt, today, timeZone, clock);
  const edited = formatMoment(editedAt, today, timeZone, clock);
  const completed =
    completedAt && formatMoment(completedAt, today, timeZone, clock);
  return [
    `Created ${created}`,
    ...(edited === created || edited === completed ? [] : [`Edited ${edited}`]),
    ...(completed ? [`Completed ${completed}`] : []),
  ];
}
