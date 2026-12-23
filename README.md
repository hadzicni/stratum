# Stratum

A deliberately simple, professional task manager.

The "Today" view lists open tasks due today or earlier, plus tasks completed
today.

Users create an account with email and password and only see their own tasks.

## Stack

- [Next.js](https://nextjs.org) (App Router) with TypeScript in strict mode
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)
- [PostgreSQL](https://www.postgresql.org) with
  [Drizzle ORM](https://orm.drizzle.team)
- [Better Auth](https://www.better-auth.com)
- [Vitest](https://vitest.dev)
- [pnpm](https://pnpm.io)

## Getting started

Requires [mise](https://mise.jdx.dev) (or the Node.js version from `mise.toml`),
pnpm and Docker.

```bash
mise install
pnpm install
cp .env.example .env # then set BETTER_AUTH_SECRET
docker compose up -d --wait
pnpm db:migrate
pnpm dev
```

Then open <http://localhost:3000> and create an account.

## Commands

| Command             | Description                            |
| ------------------- | -------------------------------------- |
| `pnpm dev`          | Start the development server           |
| `pnpm build`        | Create a production build              |
| `pnpm start`        | Serve the production build             |
| `pnpm test`         | Run the tests (needs the database)     |
| `pnpm db:generate`  | Create a migration from schema changes |
| `pnpm db:migrate`   | Apply pending migrations               |
| `pnpm lint`         | Run ESLint                             |
| `pnpm format`       | Format all files                       |
| `pnpm format:check` | Check formatting                       |

## Before deploying

- Anyone who can reach the app can create an account, and email addresses are not
  verified. Set `disableSignUp` in `src/lib/auth.ts` to close registration.
- Set `BETTER_AUTH_URL` to the public HTTPS URL and use a separate
  `BETTER_AUTH_SECRET`.
- Run the app behind a proxy that overwrites the `X-Forwarded-For` header.
  Otherwise clients can bypass the rate limit for sign-in and registration by sending their own.
- The rate limit is kept in memory, so it does not work across several instances
  or on serverless platforms without changing its storage.

## License

[MIT](LICENSE)
