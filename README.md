<img src="src/app/icon.svg" alt="Stratum logo" width="72" height="72">

# Stratum

A calm workspace for pages and tasks. Tasks move across a board, and pages
nest inside each other.

The sidebar leads to every view. On a phone, a bar at the bottom leads to the board,
the week, a new task, the search and the sidebar.

The profile, behind the name in the sidebar, is about the user: a picture, the first and last name, the
date of birth if they want to say it, the email, the password, the devices that are signed in and all data to take along. The account can be
deleted there with everything in it. Signing in lasts 30 days, or without "Stay signed in" until the browser is closed. The settings next to it belong to the device: the
theme, how dense the cards are and which view opens first. "About" at their end has the
version with what is new in it, the source code and the shortcuts.

After an update, a small card says so once, on whichever device comes first, and opens
the list of what is new. A tab that was open during the update offers to reload.

Pages have a title and an icon and can contain any number of other pages. The sidebar shows them as a tree, where they can be dragged to another
place; the menu next to each page does the same by keyboard and on a phone.
Folders keep pages together. A folder has a name but no text, and can contain pages and other
folders. A click on it in the sidebar folds it, and "Open" in its menu shows what is inside.
The menu at the top of a page says when it was created and last edited, and a folder shows the
last edit next to each of its pages. In a wide window, that is in a column next to the text,
together with the open tasks, the headings, the pages inside and the pages that link to it.
A page can be duplicated with the pages inside it. Its tasks become new, open tasks.
An empty page can start from a template: one of three that are there, or any page that was
saved with "Save as template" in its menu.
Pages marked with the star also appear under "Favorites". Deleted pages and tasks stay in
the trash until they are restored or deleted for good, one by one or all at once with
"Empty trash".

"Copy link" in the menu of a page copies its address, and "Download as Markdown" saves it as a
file. "Download everything" in
the profile saves an archive with all pages in folders, the templates, and the tasks as
Markdown and JSON, together with the picture and the date of birth of the user. In Markdown, the icon of a page is
a value above its title, which an import reads again. "Import" next to it makes pages of Markdown files, folders and archives,
such as those of other apps, which can also be dropped into the profile.

The text of a page consists of blocks: headings, lists, checklists, tasks, toggles,
tables, quotes, callouts, code and dividers. Press `/` for the list of blocks, or type
the usual Markdown, such as `#`, `-`, `[ ]` or `>`. Selecting text shows the formatting.
The handle next to a block drags it to another place, and a click on it opens a menu. By
keyboard, `Alt+Shift+↑/↓` moves the block, `Cmd+/` opens its menu and `Alt+F10` leads to
the formatting. `Cmd+Enter` folds or unfolds a toggle, and `Tab` moves the line below
one into it. In a table, `Tab` leads to the next cell and adds a row after the last one.
The handles at its edge move a row or column and open a menu for it, the "+" next to it
adds one, and by keyboard `Alt+Shift` with an arrow and `Cmd+/` do the same. Code is
shown in the colors of its language, which is chosen at its corner or typed as in
"```ts", and `Tab` indents it. Changes save themselves, and the corner says when that
was. If a page was changed somewhere else in the meantime, Stratum asks which version to keep.

Type `[[` and a name to link to a task or another page, or to create the page. The link
always shows the current title, and that of a task also completes and opens it. While the pointer rests on
a link to a page, or the link is selected, the beginning of the page appears next to it. A page lists at its end which pages link to it.

A task in a page is a full task. It also appears in the views
below, with a link to its page. Removing it from the page deletes it, and undoing
that brings it back. A checklist is for things that need neither a date nor a
status.

The app opens with the board, unless the settings say otherwise. Its columns show the status of each task: "To do",
"Doing" and "Done". Drag a task to another column, or up and down to put what
matters most at the top. "Done" goes back seven days. On a phone, the board
shows one column at a time. A list such as "Home" or "Work" is a board with only
its tasks. A click on the icon next to its name changes it. In the sidebar, drag the lists
into your own order, or move the one that has the focus with `Alt` and an arrow.

The statuses are up to you. `+` next to the last column adds one, such as "Waiting" or
"Review", and the menu at the top of a column renames it, moves it or deletes it, which
puts its tasks back into "To do". The first and the last column can have another name, but
always stay: new tasks start in one, and completed ones end in the other. There is room for
eight columns, and all lists share them.

Every other view shows the status too: a task that is neither to do nor done has a dot in
its circle, with the name of the status next to it.
The menu next to a task changes its status everywhere, also by keyboard and on a
phone. Checking a task off moves it to "Done".

A click on a task opens it in a dialog with its notes, status, date, repetition
and list. Changes apply with "Save"; `Esc` discards them. Below, it says when the task was
created, last edited and completed.

A task can have steps, and its card shows how many are done. `Enter` adds the next step
and `Backspace` removes an empty one; pasting a list adds one for each line.
`Alt+↑/↓` moves a step, as does the handle next to it. Checking a step saves it at once. The next
task of a repeating one starts with all steps open.

The board also works by keyboard. The arrow keys go from card to card, `1` to `8`
move a card to the column in that place, `Alt+↑/↓` moves it up and down, `d` duplicates
it, and `Enter` opens it.

"Filter" (`f`) shows only certain lists, only what is due today or only what is overdue. A
click on "2 due today" or "1 overdue" above the board does the same. The filter is in the
address, so it can be a bookmark.

To change several tasks at once, select their cards: with `Cmd` (`Ctrl`) and a click, with
`x`, or with "Select" in the menu of a card. `Shift` selects everything in between, with a
click or `↑/↓`. While something is selected, a click on any other card adds it, and a bar
at the bottom changes the status, date or list of all of them or deletes them. One "Undo"
takes it back.

A task with a date can have a time, such as 14:30, which is picked next to the date. It
then comes before the others of its day, in the order of the clock, and keeps the time when
it moves to another day or repeats. It is not overdue before the day is over.

A task needs no date, and starts without one. "No date" in its dialog or menu takes it away
again. Such a task is on the board, in lists, in its page and in the search, but out of the
week. Only repeating tasks always have a date.

The "Week" view shows the tasks with a date: seven days, each weekday in its
own color. One day is open and lists its tasks; the others are strips with a
circle for each open task, and a click opens them. It starts with today, which
also lists what is left over from earlier weeks. The arrows lead to other weeks.
Completed tasks stay on the day they were completed.

Each day can have a note: "Write a note" in the open day creates a page for it. A small
sheet marks the days that have one, also in the month.

The "Month" view shows the same strips with all weeks of a month. A click on a day opens it
in the week, its "+" adds a task on it, and a task can be dragged to another day. With the
keyboard, the arrows go from day to day, and `Alt` with an arrow moves the task that has
the focus.

In the week, drag a task onto another day to move it, or use its menu in any
view. "Left over" moves everything from earlier days to today at once. Each move
to another day can be undone.

"Review" in the week looks back on it: what got done on each day, what is still open and
what comes next. One click moves the rest to the next Monday, or to today for a week that
is over.

The "Completed" view lists what got done, day by day: the last 100 tasks, and with "Show
more" those before. "Filter" (`f`) shows only certain lists.
Each task can have notes with links.
A task can repeat every day, weekday, week, month or year. "Custom…" makes it every so many
of them, on several weekdays or on the last day of the month.
Completing a repeating task creates it again for its next date. Moving one
keeps the dates of the others: a task for every Monday stays on Mondays. Changing its
date in the form starts a new series instead.

Press `n` to start typing a new task. It has no date until you pick one from the
calendar. Only in the week, it is for the open day. `#` and the name of a list puts the
task there, as in "Call Anna #Work", and `Tab` completes the name. This works wherever a
task can be typed.

`Cmd+K` (`Ctrl+K`) opens the search from anywhere. It finds pages by their title
and text, tasks by their title, notes and steps, and lists by their name, and jumps to
them. Whatever you type can also become a new page or a task. `→` shows what can be done
with a task or page that was found: change its status or its date, or move the page into
another one. What you used last comes first, on whichever device it was. While
text in a page is selected, `Cmd+K` adds a link instead. `/` opens the search too.

`g` and a letter lead to a view: `b` to the board, `w` to the week, `m` to the month and
`p` to the last page. `?` shows all shortcuts, those of the current view first.

Users create an account with email and password and only see their own tasks. A
click on the name opens the profile, where they can change both and sign out all devices.

The app follows the light or dark mode of the system. The button at the bottom of
the sidebar switches between the two, and the settings go back to the system.

## Stack

- [Next.js](https://nextjs.org) (App Router) with TypeScript in strict mode
- [Tailwind CSS](https://tailwindcss.com)
- [shadcn/ui](https://ui.shadcn.com)
- [PostgreSQL](https://www.postgresql.org) with
  [Drizzle ORM](https://orm.drizzle.team)
- [Tiptap](https://tiptap.dev) for the block editor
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
pnpm dev
```

`pnpm dev` starts the database in Docker, applies pending migrations and then
starts the app. The database keeps running afterwards; stop it with
`docker compose stop`.

Then open <http://localhost:3000> and create an account.

## Commands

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

## Releases

[release-please](https://github.com/googleapis/release-please) derives versions
and the changelog from the commit messages on `main`: `fix` bumps the patch
version, `feat` the minor version and breaking changes the major version.

1. After each merge, it opens or updates a release pull request with the new
   version and changelog.
2. Approve the workflow run in that pull request so that CI checks it.
3. Merge it to publish the tag and the
   [GitHub release](https://github.com/hadzicni/stratum/releases).

The app shows its version at the bottom of the sidebar and links to the release notes.

## Deployment

The app runs as a Docker container. See
[Deploying with Dokploy](docs/deployment.md).

## License

[MIT](LICENSE)
