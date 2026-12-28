import {
  boolean,
  date,
  index,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { version } from "@/lib/repository";

// Tables required by Better Auth, based on `pnpm dlx auth generate`.
// The export names must match Better Auth's model names.

const createdAt = timestamp("created_at", { withTimezone: true })
  .notNull()
  .defaultNow();
const updatedAt = timestamp("updated_at", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

export const user = pgTable("user", {
  id: uuid("id").primaryKey().defaultRandom(),
  // What Better Auth calls the name, see `getAuth()`.
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  // Not from Better Auth: the last version whose news the user has seen. A new user
  // has nothing to catch up on. Unset for users from before this was stored.
  seenRelease: text("seen_release").$defaultFn(() => version),
  // Not from Better Auth: what the user calls "To do" and "Done", unless it is that.
  todoTitle: text("todo_title"),
  doneTitle: text("done_title"),
  // Not from Better Auth: the same as in `statuses`, for these two columns.
  todoLimit: smallint("todo_limit"),
  todoFolded: boolean("todo_folded").notNull().default(false),
  doneFolded: boolean("done_folded").notNull().default(false),
  // Not from Better Auth: whether things in the trash are deleted after a while.
  trashExpires: boolean("trash_expires").notNull().default(false),
  // Not from Better Auth, and only there if the user wants to say it.
  birthDate: date("birth_date"),
  // Not from Better Auth: whether the user may see the admin view.
  isAdmin: boolean("is_admin").notNull().default(false),
  // Not from Better Auth: since when an admin keeps the user from signing in.
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  // Not from Better Auth: the last week the user was counted in `weekly_numbers`.
  activeWeek: date("active_week"),
  createdAt,
  updatedAt,
});

export const session = pgTable(
  "session",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt,
    updatedAt,
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt,
    updatedAt,
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt,
    updatedAt,
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);
