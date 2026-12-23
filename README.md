# Stratum

A deliberately simple, professional task manager.

The "Today" view lists open tasks due today or earlier, plus tasks completed
today.

> **Do not deploy this publicly yet.** There is no authentication, so anyone who
> can reach the app can read and change all tasks.

## Stack

- [Next.js](https://nextjs.org) (App Router) with TypeScript in strict mode
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)
- [PostgreSQL](https://www.postgresql.org) with
  [Drizzle ORM](https://orm.drizzle.team)
- [Vitest](https://vitest.dev)
- [pnpm](https://pnpm.io)

## Getting started

Requires [mise](https://mise.jdx.dev) (or the Node.js version from `mise.toml`),
pnpm and Docker.

```bash
mise install
pnpm install
cp .env.example .env
docker compose up -d --wait
pnpm db:migrate
pnpm dev
```

Then open <http://localhost:3000>.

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

## License

[MIT](LICENSE)
