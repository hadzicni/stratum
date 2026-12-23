# Stratum

A deliberately simple, professional task manager.

> Early foundation: the app currently shows an empty "Today" view.

## Stack

- [Next.js](https://nextjs.org) (App Router) with TypeScript in strict mode
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)
- [pnpm](https://pnpm.io)

## Getting started

Requires [mise](https://mise.jdx.dev) (or the Node.js version from `mise.toml`)
and pnpm.

```bash
mise install
pnpm install
pnpm dev
```

Then open <http://localhost:3000>.

## Commands

| Command             | Description                  |
| ------------------- | ---------------------------- |
| `pnpm dev`          | Start the development server |
| `pnpm build`        | Create a production build    |
| `pnpm start`        | Serve the production build   |
| `pnpm lint`         | Run ESLint                   |
| `pnpm format`       | Format all files             |
| `pnpm format:check` | Check formatting             |

## License

[MIT](LICENSE)
