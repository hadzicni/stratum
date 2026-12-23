import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import { REPEATS } from "@/lib/repeat";

import { user } from "./auth-schema";

export * from "./auth-schema";

export const lists = pgTable(
  "lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "lists_name_length",
      sql`char_length(${table.name}) between 1 and 50`,
    ),
    index("lists_user_id_idx").on(table.userId),
  ],
);

export type List = typeof lists.$inferSelect;

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    // Deleting a list keeps its tasks.
    listId: uuid("list_id").references(() => lists.id, {
      onDelete: "set null",
    }),
    // A calendar date without a time zone, so a task never shifts to another day.
    dueDate: date("due_date", { mode: "string" }).notNull(),
    repeat: text("repeat", { enum: REPEATS }),
    // The first due date of a repeating task, which sets the day of the others.
    repeatStart: date("repeat_start", { mode: "string" }),
    // The completed task that created this one, so that reopening can undo it.
    repeatOf: uuid("repeat_of").references((): AnyPgColumn => tasks.id, {
      onDelete: "set null",
    }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    // Deleted tasks are kept for a while so that deleting can be undone.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "tasks_title_length",
      sql`char_length(${table.title}) between 1 and 200`,
    ),
    check(
      "tasks_repeat",
      sql`${table.repeat} in ('daily', 'weekly', 'monthly', 'yearly')`,
    ),
    // Completing a task twice at the same time creates only one next task.
    unique("tasks_repeat_of_key").on(table.repeatOf),
    check("tasks_notes_length", sql`char_length(${table.notes}) <= 5000`),
    index("tasks_user_id_due_date_idx").on(table.userId, table.dueDate),
    index("tasks_list_id_idx").on(table.listId),
  ],
);

export type Task = typeof tasks.$inferSelect;
