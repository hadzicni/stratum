import { formatLongDate } from "@/lib/due-date";
import { getToday } from "@/lib/request-date";

export async function TodayDate() {
  const { today } = await getToday();
  return formatLongDate(today);
}
