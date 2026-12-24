<!--
The title becomes the commit message on main and the line in the changelog:
type(scope): summary, for example "feat: add task list".
-->

## Why

<!-- The problem this solves. Link an issue with "Closes #123" if there is one. -->

## What changed

<!-- What is different for the user, then what matters in the code. -->

## Notes for the review

<!--
New dependencies, migrations, decisions worth a second look, and what was not
tested. Remove this section if there is nothing to say.
-->

## Checks

- [ ] `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e` pass
- [ ] New logic has tests, and a fixed bug has one that failed before
- [ ] Changes to the interface work at 320 px, by keyboard, and in light and dark mode
- [ ] Migrations work while the previous version is still running
- [ ] `README.md`, `CLAUDE.md` and `docs` still match
