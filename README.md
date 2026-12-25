<div align="center">
  <img src="src/app/icon.svg" alt="" width="80" height="80">
  <h1>Stratum</h1>
  <p><strong>A calm workspace for pages and tasks.</strong></p>
  <p>Write in nested pages, move tasks across a board, and see them in your week.</p>
  <p>
    <a href="https://github.com/hadzicni/stratum/releases"><img src="https://img.shields.io/github/v/release/hadzicni/stratum?style=flat-square&label=release&color=5b6472" alt="Latest release"></a>
    <a href="https://github.com/hadzicni/stratum/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/hadzicni/stratum/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status"></a>
    <a href="LICENSE"><img src="https://img.shields.io/github/license/hadzicni/stratum?style=flat-square&color=5b6472" alt="MIT license"></a>
  </p>
  <p>
    <a href="docs/guide.md">Guide</a> ·
    <a href="#getting-started">Getting started</a> ·
    <a href="docs/deployment.md">Deployment</a> ·
    <a href="CHANGELOG.md">Changelog</a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/board-dark.webp">
  <img src="docs/images/board-light.webp" alt="The board with the date of today in a band above its columns, next to the sidebar with projects, pages and lists">
</picture>

## What it does

- **Pages** nest inside each other, in folders if you like. Write with blocks or Markdown, add images
  and files, link pages and tasks with `[[`, and start from templates.
- **Board** with columns of your own. Drag tasks, filter them, or change several at once.
- **Projects** with a board of their own next to their notes, their progress and an end date.
- **Week, month and year** in which every weekday has its own color. Drag a task to another day, write
  a note for the day, and look back with a review.
- **Tasks** have steps, notes, lists, times, priorities and repetitions, and can wait for each other.
  A task written in a page is the same task on the board and in the week.
- **Search and commands** with `Cmd+K`, and shortcuts for nearly everything. `?` shows them.
- **Your data** stays yours: download everything as Markdown and JSON, import it again, or import
  Markdown from other apps.
- Works on a phone, by keyboard, and in light and dark mode.

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/page-dark.webp">
        <img src="docs/images/page-light.webp" alt="A page about a new kitchen with an image, tasks and a callout, and a column with what there is to know about it">
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/project-dark.webp">
        <img src="docs/images/project-light.webp" alt="A project with its progress and end date above a board with only its tasks, next to its notes">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center">Tasks and images live in the text of a page</td>
    <td align="center">A project, with its tasks and its notes</td>
  </tr>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/week-dark.webp">
        <img src="docs/images/week-light.webp" alt="The week as seven strips, with today open in its full color and the tasks of the other days in short">
      </picture>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/year-dark.webp">
        <img src="docs/images/year-light.webp" alt="The year with a column for each month, in which every day is a thin layer with a bar for its tasks">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center">The week, with one day open</td>
    <td align="center">The year, with each day as a layer</td>
  </tr>
</table>

The [guide](docs/guide.md) describes everything in detail.

## Getting started

You need [mise](https://mise.jdx.dev) (or the Node.js version from `mise.toml`),
[pnpm](https://pnpm.io) and Docker.

```bash
mise install
pnpm install
cp .env.example .env # then set BETTER_AUTH_SECRET
pnpm dev
```

Then open <http://localhost:3000> and create an account.

`pnpm dev` starts the database in Docker, applies pending migrations and then starts the app. The
database keeps running afterwards; stop it with `docker compose stop`.

To run Stratum on a server, see [Deploying with Dokploy](docs/deployment.md).

## Development

| Command             | Description                            |
| ------------------- | -------------------------------------- |
| `pnpm dev`          | Start the database and the app         |
| `pnpm build`        | Create a production build              |
| `pnpm start`        | Serve the production build             |
| `pnpm test`         | Run the tests (needs the database)     |
| `pnpm test:e2e`     | Build the app and test it in a browser |
| `pnpm db:generate`  | Create a migration from schema changes |
| `pnpm db:migrate`   | Apply pending migrations               |
| `pnpm lint`         | Run ESLint                             |
| `pnpm format`       | Format all files                       |
| `pnpm format:check` | Check formatting                       |

Built with [Next.js](https://nextjs.org) and TypeScript, [Tailwind CSS](https://tailwindcss.com),
[shadcn/ui](https://ui.shadcn.com), [Tiptap](https://tiptap.dev),
[PostgreSQL](https://www.postgresql.org) with [Drizzle ORM](https://orm.drizzle.team), and
[Better Auth](https://www.better-auth.com). Tested with [Vitest](https://vitest.dev) and
[Playwright](https://playwright.dev).

<details>
<summary>How a release is made</summary>

[release-please](https://github.com/googleapis/release-please) derives versions and the changelog
from the commit messages on `main`: `fix` bumps the patch version, `feat` the minor version and
breaking changes the major version.

1. After each merge, it opens or updates a release pull request with the new version and changelog.
2. Approve the workflow run in that pull request so that CI checks it.
3. Merge it to publish the tag and the [GitHub release](https://github.com/hadzicni/stratum/releases).

The app shows its version at the bottom of the settings and links to the release notes.

</details>

## License

[MIT](LICENSE)
