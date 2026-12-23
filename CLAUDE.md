# Stratum

A deliberately simple, professional task manager. Prefer the simplest solution
that works.

@AGENTS.md

## Stack

- Next.js (App Router, Cache Components enabled), React, TypeScript (strict)
- Tailwind CSS v4, configured in `src/app/globals.css` (no Tailwind config file)
- shadcn/ui (`base-nova` style on Base UI, neutral base color)
- `next-themes` for light and dark mode, following the system setting
- pnpm, pinned in `package.json`; Node.js, pinned in `mise.toml`

## Commands

- `pnpm dev`: start the development server
- `pnpm lint`: run ESLint
- `pnpm format`: format all files with Prettier
- `pnpm format:check`: check formatting
- `pnpm build`: production build, including type checking

Run `pnpm lint`, `pnpm format:check` and `pnpm build` before finishing a change.
CI runs the same three checks.

## Structure

- `src/app`: routes, layouts and global styles
- `src/components/ui`: shadcn/ui components, added with
  `pnpm dlx shadcn@latest add <component>`
- `src/components`: app components
- `src/lib`: shared utilities

## Conventions

- Everything is in English: UI text, code, comments, docs and commit messages.
- Import from `src/` with the `@/*` alias.
- Use Server Components by default; add `"use client"` only where needed.
- Style with theme tokens such as `bg-background` and `text-muted-foreground`,
  not hard-coded colors, so both themes keep working.
- Ask before adding a dependency.
- Use Conventional Commits, for example `feat: add task list`.
- Work on feature branches and merge through squashed pull requests.
- This repository is public: never commit secrets, `.env` files or personal data.
