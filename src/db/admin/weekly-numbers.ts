import { gt, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user, weeklyNumbers } from "@/db/schema";
import { addDays, getWeek, MONDAY } from "@/lib/dates/week";

const thisWeek = sql`date_trunc('week', now() at time zone 'utc')::date`;

/** Counts a new account. */
export async function countRegistered(): Promise<void> {
  await getDb().execute(sql`
    insert into ${weeklyNumbers} (week, registered) values (${thisWeek}, 1)
    on conflict (week) do update set registered = ${weeklyNumbers.registered} + 1
  `);
}

/** Counts a user who is here, once in each week. */
export async function countActive(userId: string): Promise<void> {
  await getDb().execute(sql`
    with counted as (
      update ${user} set active_week = ${thisWeek}
      where ${user.id} = ${userId} and ${user.activeWeek} is distinct from ${thisWeek}
      returning 1
    )
    insert into ${weeklyNumbers} (week, active) select ${thisWeek}, 1 from counted
    on conflict (week) do update set active = ${weeklyNumbers.active} + 1
  `);
}

export type WeekNumbers = { week: string; registered: number; active: number };

/** Lists the last weeks up to this one, the first one first, also those without anything. */
export async function listWeeks(count: number): Promise<WeekNumbers[]> {
  const [start] = getWeek(new Date().toISOString().slice(0, 10), MONDAY);
  const rows = await getDb()
    .select()
    .from(weeklyNumbers)
    .where(gt(weeklyNumbers.week, addDays(start, -7 * count)));
  return Array.from({ length: count }, (_, index) => {
    const week = addDays(start, 7 * (index + 1 - count));
    return (
      rows.find((row) => row.week === week) ?? {
        week,
        registered: 0,
        active: 0,
      }
    );
  });
}
