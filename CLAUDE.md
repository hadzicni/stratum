# Stratum

A deliberately simple, professional task manager. Prefer the simplest solution
that works.

@AGENTS.md

## Stack

- Next.js (App Router, Cache Components enabled), React, TypeScript (strict)
- Tailwind CSS v4, configured in `src/app/globals.css` (no Tailwind config file)
- shadcn/ui (`base-nova` style on Base UI, neutral base color)
- `next-themes` for light and dark mode, following the system setting
  until the user switches
- PostgreSQL 18 (`compose.yaml` for local development) with Drizzle ORM and `pg`
- Better Auth with email and password
- Vitest
- pnpm, pinned in `package.json`; Node.js, pinned in `mise.toml` and `Dockerfile`
- Docker image deployed with Dokploy, see `docs/deployment.md`

## Commands

- `pnpm dev`: start the database, apply pending migrations and start the
  development server
- `pnpm lint`: run ESLint
- `pnpm format`: format all files with Prettier
- `pnpm format:check`: check formatting
- `pnpm test`: run the tests; needs `docker compose up -d --wait`
- `pnpm db:generate`: create a migration after changing `src/db/schema.ts`
- `pnpm db:migrate`: apply pending migrations
- `pnpm build`: production build, including type checking

Run `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm build` before
finishing a change. CI runs the same checks.

## Structure

- `src/app`: routes, layouts and global styles
- `src/components/ui`: shadcn/ui components, added with
  `pnpm dlx shadcn@latest add <component>`
- `src/components`: app components
- `src/lib`: shared utilities
- `src/db`: schema, database client and queries
- `drizzle`: generated migrations; never edit one that has been applied

## Conventions

- Everything is in English: UI text, code, comments, docs and commit messages.
- Import from `src/` with the `@/*` alias.
- Use Server Components by default; add `"use client"` only where needed.
- Style with theme tokens such as `bg-background` and `text-muted-foreground`,
  not hard-coded colors, so both themes keep working.
- Due dates are calendar dates without a time zone. Derive "today" from the
  user's time zone with `getToday()`, never from the server's.
- Call `await io()` before reading the current time in a Server Component. The
  build does not catch a missing call; it fails at runtime.
- The container applies migrations on start while the previous version may still
  be running, so keep them compatible with the previous version.
- Read environment variables at request time; the image is built without them.
- Validate all Server Action arguments; they are public endpoints.
- Call `requireUser()` in every Server Action and wherever user data is read, and
  pass its `id` to the query. `src/proxy.ts` only checks that a cookie exists.
- Every query on user data filters by `userId`. Task queries use `visibleTo()`,
  which also hides deleted tasks.
- Sign in and register through the `/api/auth` route, never through `auth.api` in a Server
  Action, because only the route is rate limited.
- Add tests for new logic. Database tests only use `TEST_DATABASE_URL`.
- Ask before adding a dependency.
- Use Conventional Commits, for example `feat: add task list`.
- release-please sets the version and writes `CHANGELOG.md` from the pull request
  titles. Never edit either by hand, and never create tags.
- Work on feature branches and merge through squashed pull requests.
- This repository is public: never commit secrets, `.env` files or personal data.
