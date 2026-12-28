import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import type { JSONContent } from "@tiptap/core";

import { user } from "@/db/auth-schema";
import { TIME_PATTERN } from "@/lib/dates/due-date";
import { REPEAT_PATTERN, type Repeat } from "@/lib/dates/repeat";
import { IMAGE_TYPES, type StoredFile } from "@/lib/files/files";
import type { Notes } from "@/lib/tasks/notes";
import type { Priority } from "@/lib/tasks/priority";
import type { Step } from "@/lib/tasks/task-input";

export * from "@/db/auth-schema";

const bytea = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => "bytea",
  toDriver: (bytes) => Buffer.from(bytes),
});

/**
 * The IDs of the files in the content of a page, version or template, which the database finds
 * itself, so that none can be missed.
 */
const fileIds = () =>
  jsonb("file_ids")
    .$type<string[]>()
    .generatedAlwaysAs(
      sql`jsonb_path_query_array(content, 'strict $.** ? (@.type == "image" || @.type == "file").attrs.id')`,
    );

/** Apart from the user, who is read with every request. */
export const userPictures = pgTable(
  "user_pictures",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    /** A new one for each picture, so that browsers can keep what they have. */
    id: uuid("id").notNull(),
    /** A JPEG. */
    data: bytea("data").notNull(),
  },
  (table) => [
    check("user_pictures_size", sql`octet_length(${table.data}) <= 512000`),
  ],
);

/** What an admin decides for everyone. Has one row at most, and none before the first change. */
export const serverSettings = pgTable(
  "server_settings",
  {
    id: boolean("id").primaryKey().default(true),
    /** Whether anyone who can reach the app may create an account. */
    signUpOpen: boolean("sign_up_open").notNull().default(false),
  },
  (table) => [check("server_settings_one_row", sql`${table.id}`)],
);

/** What whoever runs the server tells everyone who uses it. There is no row before that. */
export const legalTexts = pgTable("legal_texts", {
  /** One of `LEGAL_TEXTS`. */
  kind: text("kind").primaryKey(),
  /** Like the text of a page. */
  content: jsonb("content").$type<JSONContent>().notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/**
 * What admins did, for a year. It refers to accounts instead of repeating who they belong
 * to, so that nothing about someone is left here once their account is gone.
 */
export const adminLog = pgTable(
  "admin_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    /** One of `ADMIN_ACTIONS`. */
    action: text("action").notNull(),
    adminId: uuid("admin_id").references(() => user.id, {
      onDelete: "set null",
    }),
    /** Whose account it was about, if it was about one and is still there. */
    userId: uuid("user_id").references(() => user.id, { onDelete: "set null" }),
    /** Only of a deleted account, since nothing else says which one it was. */
    email: text("email"),
  },
  (table) => [
    index("admin_log_at_idx").on(table.at),
    // For deleting a user.
    index("admin_log_admin_id_idx").on(table.adminId),
    index("admin_log_user_id_idx").on(table.userId),
  ],
);

/**
 * How many accounts were added and used in each week, which starts on Monday in UTC. Only
 * has the sums, so that nobody can see when someone was here, and keeps them when an
 * account is deleted. A week without anything has no row.
 */
export const weeklyNumbers = pgTable("weekly_numbers", {
  week: date("week").primaryKey(),
  registered: integer("registered").notNull().default(0),
  active: integer("active").notNull().default(0),
});

/** What a user opened or chose, for the order in the menus. */
export const recentItems = pgTable(
  "recent_items",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // The ID of a page, list or task, or the name of a view or command. What is gone
    // is never shown, and makes room for others in time.
    item: text("item").notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.item] }),
    check(
      "recent_items_item_length",
      sql`char_length(${table.item}) between 1 and 100`,
    ),
  ],
);

export const lists = pgTable(
  "lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    icon: text("icon"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "lists_name_length",
      sql`char_length(${table.name}) between 1 and 50`,
    ),
    check(
      "lists_icon_length",
      sql`char_length(${table.icon}) between 1 and 16`,
    ),
    index("lists_user_id_idx").on(table.userId),
  ],
);

export type List = typeof lists.$inferSelect;

/**
 * What a user calls the stages between "To do" and "Done", the columns of the board from
 * left to right.
 */
export const statuses = pgTable(
  "statuses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    position: integer("position").notNull(),
    /** How many tasks should be in it at once. More are still possible. */
    limit: smallint("task_limit"),
    /** Whether the board only shows it as a strip. */
    folded: boolean("folded").notNull().default(false),
  },
  (table) => [
    check(
      "statuses_title_length",
      sql`char_length(${table.title}) between 1 and 30`,
    ),
    index("statuses_user_id_idx").on(table.userId),
  ],
);

export const pages = pgTable(
  "pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    // Unset for pages at the top level.
    parentId: uuid("parent_id"),
    /** Whether it only holds pages and other folders, and has no text. */
    isFolder: boolean("is_folder").notNull().default(false),
    title: text("title").notNull().default(""),
    /** The ID of one of `PAGE_ICONS`. */
    icon: text("icon"),
    /** The image above its title. */
    coverId: uuid("cover_id").references((): AnyPgColumn => files.id, {
      onDelete: "set null",
    }),
    /** Whether its text takes all of the width that a window has. */
    isWide: boolean("is_wide").notNull().default(false),
    /** Whether its text is only to read until the user unlocks it. */
    isLocked: boolean("is_locked").notNull().default(false),
    // The order among the pages with the same parent.
    position: integer("position").notNull().default(0),
    favoritedAt: timestamp("favorited_at", { withTimezone: true }),
    /** The calendar date that this is the note of. */
    day: date("day", { mode: "string" }),
    /** The document of the editor. Unset until something is written. */
    content: jsonb("content").$type<JSONContent>(),
    /** The words of the content, for the search. */
    contentText: text("content_text").notNull().default(""),
    /** The pages that the content links to, to list this page on them. */
    linkedPageIds: uuid("linked_page_ids").array().notNull().default([]),
    fileIds: fileIds(),
    // Counts the saves of the content, so that no save overwrites a newer one.
    revision: integer("revision").notNull().default(0),
    /** When its title, icon, cover or text last changed. */
    editedAt: timestamp("edited_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Pages moved to the trash together share the same time.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("pages_id_user_id_key").on(table.id, table.userId),
    // Includes the user, so that a page can only be inside a page of its owner.
    foreignKey({
      name: "pages_parent_fk",
      columns: [table.parentId, table.userId],
      foreignColumns: [table.id, table.userId],
    }).onDelete("cascade"),
    check("pages_title_length", sql`char_length(${table.title}) <= 200`),
    check(
      "pages_icon_length",
      sql`char_length(${table.icon}) between 1 and 16`,
    ),
    index("pages_user_id_parent_id_idx").on(table.userId, table.parentId),
    uniqueIndex("pages_user_id_day_idx").on(table.userId, table.day),
    // Whatever deletes a file looks for it here.
    index("pages_cover_id_idx").on(table.coverId),
  ],
);

export type Page = typeof pages.$inferSelect;

/** How the text of a page was before, for a while. */
export const pageVersions = pgTable(
  "page_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    pageId: uuid("page_id").notNull(),
    userId: uuid("user_id").notNull(),
    content: jsonb("content").$type<JSONContent>().notNull(),
    fileIds: fileIds(),
    /** How many words it has, to find the right one. */
    words: integer("words").notNull(),
    /** When the page was last edited with this text. */
    editedAt: timestamp("edited_at", { withTimezone: true }).notNull(),
    /** When another text took its place. */
    keptAt: timestamp("kept_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "page_versions_page_fk",
      columns: [table.pageId, table.userId],
      foreignColumns: [pages.id, pages.userId],
    }).onDelete("cascade"),
    index("page_versions_page_id_kept_at_idx").on(table.pageId, table.keptAt),
  ],
);

/** The images and files in pages, their versions and templates. Several of those can have the same one. */
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** Set for an image that browsers can show, by what is in it. */
    type: text("type", { enum: IMAGE_TYPES }),
    data: bytea("data").notNull(),
    /** When it was found that nothing has it anymore. A new one is not in a page yet. */
    unusedSince: timestamp("unused_since", { withTimezone: true }).defaultNow(),
  },
  (table) => [
    check(
      "files_name_length",
      sql`char_length(${table.name}) between 1 and 200`,
    ),
    check(
      "files_size",
      sql`octet_length(${table.data}) between 1 and 10000000`,
    ),
    index("files_user_id_idx").on(table.userId),
  ],
);

/** Tasks with a goal and, if the user wants, an end. They can come from any list. */
export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Also the title of its page. */
    name: text("name").notNull(),
    /** The ID of one of `PAGE_ICONS`, also of its page. */
    icon: text("icon"),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    /** The page with its notes, which is only shown together with it. */
    pageId: uuid("page_id").notNull(),
    // Kept for a while so that deleting can be undone, with the tasks it had.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedTaskIds: uuid("deleted_task_ids").array().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "projects_name_length",
      sql`char_length(${table.name}) between 1 and 100`,
    ),
    check(
      "projects_icon_length",
      sql`char_length(${table.icon}) between 1 and 16`,
    ),
    check("projects_dates", sql`${table.startDate} <= ${table.endDate}`),
    unique("projects_page_id_key").on(table.pageId),
    foreignKey({
      name: "projects_page_fk",
      columns: [table.pageId, table.userId],
      foreignColumns: [pages.id, pages.userId],
    }).onDelete("cascade"),
    index("projects_user_id_idx").on(table.userId),
  ],
);

export type Project = typeof projects.$inferSelect;

/** What the user saved to start new pages from. */
export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** The ID of one of `PAGE_ICONS`. */
    icon: text("icon"),
    /** As in a page, but its tasks are only text. */
    content: jsonb("content").$type<JSONContent>().notNull(),
    fileIds: fileIds(),
    // Kept for a while so that deleting can be undone.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("templates_title_length", sql`char_length(${table.title}) <= 200`),
    check(
      "templates_icon_length",
      sql`char_length(${table.icon}) between 1 and 16`,
    ),
    index("templates_user_id_idx").on(table.userId),
  ],
);

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: jsonb("notes").$type<Notes>(),
    // They are only ever read and written together with their task.
    steps: jsonb("steps").$type<Step[]>().notNull().default([]),
    /** Those of the user in `files`, with what it takes to show them. */
    files: jsonb("files").$type<StoredFile[]>().notNull().default([]),
    // Deleting a list keeps its tasks.
    listId: uuid("list_id").references(() => lists.id, {
      onDelete: "set null",
    }),
    // Deleting a project keeps its tasks too.
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "set null",
    }),
    // Set for tasks written in a page. They go to the trash and back with it.
    pageId: uuid("page_id"),
    // The block that shows the task. The tasks of a repeating task share it, and
    // the block shows the open one.
    blockId: uuid("block_id"),
    // A calendar date without a time zone, so a task never shifts to another day.
    // Tasks without one are only on the board.
    dueDate: date("due_date", { mode: "string" }),
    // Such as "14:30", on the clock of wherever the user is. Only used with a date.
    dueTime: text("due_time"),
    // From 0 for none to 3 for high, so that a day can be sorted by it.
    priority: smallint("priority").$type<Priority>().notNull().default(0),
    repeat: text("repeat").$type<Repeat>(),
    // The first due date of a repeating task, which sets the day of the others.
    repeatStart: date("repeat_start", { mode: "string" }),
    // The completed task that created this one, so that reopening can undo it.
    repeatOf: uuid("repeat_of").references((): AnyPgColumn => tasks.id, {
      onDelete: "set null",
    }),
    // Unset for "To do", where the tasks of a deleted status go. A completed task
    // keeps it for when it is reopened.
    statusId: uuid("status_id").references(() => statuses.id, {
      onDelete: "set null",
    }),
    // The place in its column. New tasks have 0 and come first, by due date.
    position: integer("position").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    // In the trash since then.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    /** When it last changed, except for its place on the board. */
    editedAt: timestamp("edited_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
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
      sql`${table.repeat} ~ ${sql.raw(`'${REPEAT_PATTERN}'`)}`,
    ),
    check(
      "tasks_due_time",
      sql`${table.dueTime} ~ ${sql.raw(`'${TIME_PATTERN}'`)}`,
    ),
    check("tasks_priority", sql`${table.priority} between 0 and 3`),
    check(
      "tasks_repeat_due_date",
      sql`${table.repeat} is null or ${table.dueDate} is not null`,
    ),
    unique("tasks_id_user_id_key").on(table.id, table.userId),
    // Completing a task twice at the same time creates only one next task.
    unique("tasks_repeat_of_key").on(table.repeatOf),
    index("tasks_user_id_due_date_idx").on(table.userId, table.dueDate),
    // Finds the few open tasks among all that were ever completed.
    index("tasks_user_id_completed_at_idx").on(table.userId, table.completedAt),
    index("tasks_list_id_idx").on(table.listId),
    index("tasks_project_id_idx").on(table.projectId),
    index("tasks_status_id_idx").on(table.statusId),
    // Includes the user, so that a task can only be in a page of its owner.
    foreignKey({
      name: "tasks_page_fk",
      columns: [table.pageId, table.userId],
      foreignColumns: [pages.id, pages.userId],
    }).onDelete("cascade"),
    index("tasks_page_id_idx").on(table.pageId),
    index("tasks_block_id_idx").on(table.blockId),
  ],
);

export type Task = typeof tasks.$inferSelect;

/** Which task waits for which other one. `saveWaitsFor()` keeps them from going in a circle. */
export const taskDependencies = pgTable(
  "task_dependencies",
  {
    userId: uuid("user_id").notNull(),
    taskId: uuid("task_id").notNull(),
    waitsForId: uuid("waits_for_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.waitsForId] }),
    check(
      "task_dependencies_not_itself",
      sql`${table.taskId} <> ${table.waitsForId}`,
    ),
    // Both include the user, so that a task can only wait for one of its owner.
    foreignKey({
      name: "task_dependencies_task_fk",
      columns: [table.taskId, table.userId],
      foreignColumns: [tasks.id, tasks.userId],
    }).onDelete("cascade"),
    foreignKey({
      name: "task_dependencies_waits_for_fk",
      columns: [table.waitsForId, table.userId],
      foreignColumns: [tasks.id, tasks.userId],
    }).onDelete("cascade"),
    index("task_dependencies_waits_for_id_idx").on(table.waitsForId),
  ],
);
