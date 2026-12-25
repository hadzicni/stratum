import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";

import {
  countActive,
  countRegistered,
  listWeeks,
} from "@/db/admin/weekly-numbers";
import { getDb } from "@/db/index";
import { user, weeklyNumbers } from "@/db/schema";
import { addDays } from "@/lib/dates/week";

const addUser = async (firstName: string) => {
  const [{ id }] = await getDb()
    .insert(user)
    .values({ firstName, lastName: "Test", email: `${firstName}@example.com` })
    .returning({ id: user.id });
  return id;
};

beforeEach(async () => {
  await getDb().delete(user);
  await getDb().delete(weeklyNumbers);
});

afterAll(async () => {
  await getDb().delete(weeklyNumbers);
  await getDb().$client.end();
});

it("counts everyone once in a week, also at the same time", async () => {
  const [first, second] = [await addUser("a"), await addUser("b")];
  await Promise.all([first, first, second, first].map(countActive));
  const [week] = await listWeeks(1);
  expect(week).toMatchObject({ registered: 0, active: 2 });

  // The last time was in another week.
  await getDb()
    .update(user)
    .set({ activeWeek: addDays(week.week, -7) })
    .where(eq(user.id, first));
  await countActive(first);
  expect((await listWeeks(1))[0].active).toBe(3);
});

it("keeps the numbers when an account is deleted", async () => {
  const id = await addUser("a");
  await countRegistered();
  await countActive(id);
  await getDb().delete(user);
  await countActive(id);
  expect((await listWeeks(1))[0]).toMatchObject({ registered: 1, active: 1 });
});

it("lists all weeks up to this one", async () => {
  const [week] = await listWeeks(1);
  await getDb()
    .insert(weeklyNumbers)
    .values([
      { week: addDays(week.week, -14), registered: 5, active: 7 },
      { week: addDays(week.week, -21), registered: 1, active: 1 },
    ]);
  expect(await listWeeks(3)).toEqual([
    { week: addDays(week.week, -14), registered: 5, active: 7 },
    { week: addDays(week.week, -7), registered: 0, active: 0 },
    week,
  ]);
});
