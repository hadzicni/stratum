# Stratum

A calm workspace for one person, similar to Notion: nested pages with a block
editor, a board of tasks that also appear in the week, and projects that bring both together.
Prefer the simplest solution that works.

@AGENTS.md

## Stack

- Next.js (App Router, Cache Components enabled), React, TypeScript (strict)
- Tailwind CSS v4, configured in `src/app/globals.css` (no Tailwind config file)
- shadcn/ui on Base UI, restyled for Stratum; adjust newly added components
- `next-themes` for light and dark mode, following the system setting
  until the user switches
- PostgreSQL 18 (`compose.yaml` for local development) with Drizzle ORM and `pg`
- Better Auth with email and password
- Tiptap (only its MIT packages) for the block editor
- Vitest, and Playwright for tests in a browser
- pnpm, pinned in `package.json`; Node.js, pinned in `mise.toml` and `Dockerfile`
- Docker image deployed with Dokploy, see `docs/deployment.md`

## Commands

- `pnpm dev`: start the database, apply pending migrations and start the
  development server
- `pnpm lint`: run ESLint
- `pnpm format`: format all files with Prettier
- `pnpm format:check`: check formatting
- `pnpm test`: run the tests; needs `docker compose up -d --wait`
- `pnpm test:e2e`: build the app and run the end-to-end tests; needs the database too, and
  once `pnpm exec playwright install chromium`
- `pnpm db:generate`: create a migration after changing `src/db/schema.ts`
- `pnpm db:migrate`: apply pending migrations
- `pnpm build`: production build, including type checking

Run `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e`, which includes the
build, before finishing a change. CI runs the same checks.

## Structure

- `src/app`: only routes, layouts and global styles
- `src/actions`: the Server Actions, one file for each part of the app
- `src/components/ui`: shadcn/ui components, added with
  `pnpm dlx shadcn@latest add <component>`
- `src/components`: app components, in a folder for the part of the app they belong to, such as
  `board` or `calendar`. What several parts use is in `shared`, and the frame around every view
  in `layout`
- `src/components/editor`: the block editor, with a folder for what moves blocks (`blocks`), and
  for its code, files, menus, mentions and tables
- `src/hooks`: hooks that several components use, one in each `use-*.ts`. One that belongs to a
  single component is next to it
- `src/lib`: everything without an interface of its own, in the same kind of folders. What belongs
  to no part is directly in it
- `src/lib/editor`: the blocks of a page, their rules and the server-side check
- `src/lib/server`: what runs next to the requests, such as the log
- `src/db`: schema, database client and, in the same kind of folders, the queries
- `docs/guide.md`: what the user can do, in detail; keep it up to date. `README.md` only
  introduces the app, with the pictures in `docs/images`
- `drizzle`: generated migrations; never edit one that has been applied
- `scripts`: what `pnpm dev` and the container start with, and how CI tries the image
- `tests/e2e`: the end-to-end tests, with a server and a database of their own

## Design

The look is modern, calm and its own, neither a copy of Notion nor the default
shadcn/ui style. Its heart is the board: quiet columns of tasks below the
date of today. The week shows the tasks with a date, as seven strips, one of them open. The
month shows the same strips with all of their days, and the year each day as a thin layer.

- Each weekday has its own color, and nothing else is colorful. `data-weekday` on an
  element sets it for everything inside (`text-day`, `bg-day-tint`, `bg-day-line`,
  `bg-day-open`, and checkboxes). It always says which day is meant; do not use it as
  decoration.
- The full color (`bg-day-solid`) means today and nothing else: the band that hangs from the
  top edge of the board, the strip of today in the week, its number in the month and its layer
  in the year. On the board, only a task that is due today has a color at all. In the other
  views, show a date with `DayTag`, and a task's circle in the color of its date.
- Signing in and registering have no color at all, only the app icon. Its halves make room for the form
  (`half`, in `LogoInHalves` and large in `Halves`), and close while the user waits (`data-entering`).
  The page opens with them (`Opening`). Once the user is signed in, a `Cover` closes over the form, and
  goes apart over the first view after the page load (`data-arriving`, set by `SETTINGS_SCRIPT`). Only
  these two take `duration-opening`.
- How strong these colors are is set once per theme in `globals.css`
  (`--day-solid-shade`, `--day-shade`, `--day-tint-shade`, `--day-pale-shade`). Keep the tints
  quiet.
- Code is the only other thing with color: `data-token` has one of four hues in
  `--code-shade`, which stays about half as strong as the days.
- Everything else is neutral, also `primary`: buttons, links, the current page and the
  tasks on the board that are not due today. A task that is in progress has a dot in its
  circle, and its status next to it outside of the board.
- No button is a box with a border; only what is filled in or chosen from looks like a field. `default` is
  for the main action. `secondary` is for what a section is there for, and `ghost` for what is in
  a row or next to a title. What leads to another view or dialog is `textLinkClass`, and what is on or
  off is a `SwitchSetting`, never a button that changes its name.
- Where all tasks are done anyway (`data-finished`, and "Done" on the board), their titles have
  no line through them and their circles are pale.
- The name of the app is in Newsreader next to its icon (`Wordmark`).
- The app icon is a circle in two halves that have moved apart, like layers of rock, white on
  black in both themes. Keep `Logo`, `icon.svg`, `favicon.ico` and `apple-icon.png` the same.
- On the board, the tasks of a column lie on each other like layers, without a shadow or a
  surface of the column. A card has its title and below it one line, which starts with the
  date and never wraps. In "Done", each is only a line. A status has no color.
- A priority shows as a pile of one to three layers (`PriorityMark`), never as a color. In the
  details of a task, they fall onto the pile when it changes.
- In the week, the strips of days that are over are grey, and those to come have a pale tint
  (`bg-day-pale`). Where they are wide enough, they show the titles of the tasks. Below `lg`, they
  lie on each other, and those that are over share a row, so that today is close to the top.
- Every wide view starts with the same head (`viewHeadClass`, `ViewTools`), so that its title
  is always at the same place.
- The week, the month and the year are one entry in the sidebar and in the bar of a phone, "Calendar".
  `CalendarSwitch` leads from one to the others at the same date. It is in the head from `xl` on, and
  below it on narrower screens. Its mark goes on from where it was in the last view.
- In a page, a callout is a sheet that lies on it and code is sunk into it. The strips
  of the week come back wherever something is counted or listed by its place
  (`DoneStrips`, `PageOutline`). In the review of a week, each task that got done is a
  layer in the strip of its day.
- Rust (`overdue`) is only for overdue tasks, whose date is plain text instead of a
  `DayTag`. Errors use `destructive`.
- From `md` on, every view is on one sheet (`rounded-sheet`) that lies on the background of
  the sidebar, without a shadow. The board, the week, the month and the year use all of its width
  (`getFrame()`; style what is around them with `wide:`).
- The sidebar is the one of shadcn/ui (`src/components/ui/sidebar.tsx`) with `SidebarInset` as the
  sheet. Collapsed, it only has its icons: what stays has a `tooltip`, and everything else is
  `collapsed:hidden`. Whether it is comes from a cookie, which `SETTINGS_SCRIPT` puts on `<html>`
  before the first paint. On a phone, the same content is in a `Sheet` from the left and only there
  while it is open, so nothing in it may be needed elsewhere, such as a shortcut.
  The current view is marked in it at once, without any motion. Only a page or list that is new, moved
  or gone lets the others glide.
- What the user can fold is one of `FOLDING_GROUPS`, kept in the browser (`useFoldedGroup()`). The server
  sends it open, and `SETTINGS_SCRIPT` with the styles for `data-group` folds it before the first paint.
- What there is to know about a page is in a column next to its text from `aside` on, which is later
  for a wide page (`PageLayout`), and on narrower screens in its menu and below the text. New facts about a
  page belong there. The editor puts the outline into it through `useOutlineSlot()`.
- Below `md`, there is no head: `PhoneBar` at the bottom leads to everything, and leaves
  while the user types. Below `sm`, every dialog is a sheet from the bottom that closes
  with a swipe. Ask `isCasualClose()` before something typed would be lost.
- What is elsewhere in the page is marked on `<html>`, with `useRootMark()` or by the address, never found
  with `:has()` on `<html>` or around a whole view, which takes long with many pages in the sidebar.
- Next.js keeps the last views in the page, hidden. A selector that looks for something
  open in the whole page leaves out what is in `[style*="display: none"]`, and what should
  be closed when the user comes back closes in the cleanup of an effect, as `Dialog` does.
- Tasks have round checkboxes, plain to-dos in a page square ones. `DayGroup`
  puts tasks next to their date as in an agenda.
- It should feel elegant: fine weights, room around things, and only the day of today is
  loud. `font-semibold` and `font-bold` are finer than usual, set once in `globals.css`.
- Newsreader is for titles (`font-title`), headings in a page and the numbers of days
  (`date-number`), always in a light weight. Everything else, also tasks and what is to
  click, is Hanken Grotesk. Use the text sizes of the theme.
- Everything works at a width of 320 px, by keyboard, and in both themes.
- Text never fades with `opacity`, which makes it too faint to read. What steps back, such as
  a day that is over, is `font-normal` or `text-muted-foreground`.
- Motion only answers an action, never blocks the next click, and respects reduced
  motion. It is `duration-quick` for a press or hover, `duration-calm` for what appears
  or leaves and `duration-travel` with `ease-travel` for what goes somewhere else; do not
  use other durations. Popups share `pop`, and a number that changes is a `Count`.
- What keeps its name in `data-glide` moves to its new place when the `Glide` around it
  renders again. Around what the server renders, use `GlideArea`. In the week, the dot and the
  checkbox of a task share a name. Link to another view with `ViewLink`, which shows the change.
- `BlockMotion` lets the blocks of a page slide whenever a change adds, removes or moves
  one. Commands only change the document.
- `Alt+↑/↓` moves what has the focus, in the board and in the steps of a task. A card
  with the focus has a ring around all of it.
- What shows how much is done has the class `fill`, and fills up when its view opens. On the board,
  two layers come out from under the date once nothing is left for today (`isDayFinished()`).
- While a card is dragged, only the cards that change render again: `BoardCard` is a `memo()`, and what
  it can do comes from `useSteadyActions()`. Pass it nothing that is new with every render.
- Drag tasks with `startDrag()`: a copy follows the pointer, the list shows the gap, and
  the copy settles into it.
- An empty view says what belongs there (`EmptyState`) next to its own `Drawing` of strips
  and sheets, which has no color, and a missing one leads back
  (`NotFoundMessage`). While a view loads, show its
  outline from `loading.tsx`.

## Conventions

- Everything is in English: UI text, code, comments, docs and commit messages.
- Import from `src/` with the `@/*` alias. A test is next to its file and may use `./`.
- Use Server Components by default; add `"use client"` only where needed.
- Style with theme tokens such as `bg-background` and `text-muted-foreground`,
  not hard-coded colors, so both themes keep working.
- The open day of the week is in the address (`/week?day=2026-12-24`); link to it with
  `getDayHref()`.
- The month is in the address too (`/month?month=2026-12`); link to it with
  `getMonthHref()`.
- The year is in the address in the same way (`/year?year=2026`); link to it with
  `getYearHref()`. It only counts tasks (`countTasksByDay()`), the same ones that the week lists.
- A new task has no due date (`null`) until the user picks one. It is on the board then, but
  never in the week or the month, and cannot repeat. Only in the week and on a board that
  shows what is due today, it starts with a date (`getDefaultDate()`). `openFor()` of
  `useNewTask()` opens the dialog for a certain day.
- A task with a date may have a time (`tasks.dueTime`, such as "14:30"), picked with
  `TimePicker` and shown with `formatDue()`. It sorts the tasks of a day, those with one first,
  in the queries (`dueOrder`) as in `applyMoves()`. A task is overdue by its day, never by
  its time, and without a date it has no time.
- `tasks.priority` is a number from 0 for none to 3 for high, with its names in
  `src/lib/tasks/priority.ts`. It sorts a day after the time, but never the board (`boardOrder`).
- `/` only leads to the view the user starts with, in `src/proxy.ts`. Link to the board
  with `/board`.
- What belongs to the user is in `/profile`, and what belongs to the device in `/settings`.
  Settings of the device are in cookies set by `saveSettingsAction()`; the theme is in
  `next-themes`, and `useSetTheme()` fades to it. Style denser tasks with `compact:`.
- The picture of the user is in `user_pictures`, not with the user, who is read with every
  request. The browser cuts it out as a small JPEG (`cutOut()`), and the server only takes
  what `isPicture()` accepts. Show it with `Avatar`.
- A date is picked from the calendar (`DatePopoverContent`), never typed. In the text of
  a new task it is only text, while `#` finds a list and `!` a priority (`parseTaskTags()`).
- With what a week starts and whether a day has 24 or 12 hours are settings of the device. The server
  gets them from `getToday()`, and a component in the browser from `useDatePreferences()`. Show a
  stored time with `writeTime()`. The rule of a repeating task always counts weeks from Monday on, so
  that it is the same on all devices. `getWeekNumber()` numbers weeks as in ISO 8601.
- Write dates and times for everyone, such as "24 Dec 2026" and "19:16", with the functions in
  `src/lib/dates/due-date.ts` and `formatTime()`. Never put a date together from numbers only.
- Due dates are calendar dates without a time zone. Derive "today" from the
  user's time zone with `getToday()`, never from the server's.
- Call `await io()` before reading the current time in a Server Component. The
  build does not catch a missing call; it fails at runtime.
- The container applies migrations on start while the previous version may still
  be running, so keep them compatible with the previous version.
- Read environment variables at request time; the image is built without them.
- Whatever the server prints goes through `installLog()`, which makes one line of it, also while
  developing. Write `console.info()`, `console.warn()` or `console.error()` with a text and
  the error itself. Never put what the user wrote into the text; objects are left out in
  production.
- Validate all Server Action arguments; they are public endpoints.
- Call `requireUser()` in every Server Action and wherever user data is read, and
  pass its `id` to the query. `src/proxy.ts` only checks that a cookie exists.
- Call `requireAdmin()` instead for whatever belongs to the admin view (`/admin`), also in its
  Server Actions. The first user becomes an admin (`makeFirstAdmin()`), and the only one can never
  leave others behind. An admin never sees what someone wrote.
- There may be very many accounts: `listAccounts()` reads one page of them, and counts only what is
  in those. What it shows is in the address, read by `parseAccountQuery()`.
- `src/db/admin/accounts.ts` is the only place that reads and changes the accounts of others.
  Every change goes through `changeAccount()`, which refuses the admin's own account, so that an
  admin is always left. What could take an account over also asks for the admin's password and is
  a route in `adminRoutes()`, which is rate limited. The rest is in Server Actions.
- What is stored about someone is described in the draft of the privacy policy (`LEGAL_DRAFTS`). Change
  it together with that. An admin publishes the texts, which are at `/privacy` and `/terms` then.
- `weekly_numbers` only has sums, which the hooks of `getAuth()` count. When someone was here is never
  stored, only the last week they were counted in (`user.activeWeek`).
- Whatever an admin does is written down with `logAdminAction()`, in the same transaction, and has an
  entry in `ADMIN_ACTIONS`. The log refers to accounts, and only has the email of one that an admin
  deleted. It forgets everything after a year.
- A blocked user (`user.blockedAt`) has no sessions, and gets no new one in the hook of `getAuth()`.
- What an admin decides for everyone is in `server_settings`, not in environment variables, such as
  whether registration is open (`isSignUpOpen()`).
- `editedAt` says when a page or task was last edited (`HistoryLines`). Set it with whatever
  changes what is in one, but not with its place, the trash or a favorite.
- What every page or task in a list has, such as its menu and dialogs, only does work once
  it is open: put it into a component inside of the popup. With 1500 pages, anything else
  takes seconds.
- Compare `completedAt` with `completedFrom()` and `completedUntil()`, which use its index.
- Every query on user data filters by `userId`. Task queries use `visibleTo()`,
  which also hides deleted tasks, and page queries `visiblePages()`.
- A folder is a page with `isFolder`, so everything about the tree works for it too. It never
  has text or tasks: whatever writes those to a page must refuse a folder. Pass `isFolder` to
  `PageIcon`. In an export it is only a folder, without its icon, and a folder without a
  page next to it becomes one in an import.
- The icon of a page or callout is the ID of one of `PAGE_ICONS`, which are icons of Lucide,
  never an emoji. The ID comes from the name, so do not rename or remove one. In the editor,
  `CalloutWithView` draws it. In Markdown, it is `icon` above the title, and the word at the
  start of a callout (`toAlert()`).
- A list has an icon of the same `PAGE_ICONS`; show it with `ListIcon` from
  `@/components/lists/list-icon`. `listLists()` returns the lists in the user's own order, which
  every menu keeps.
- Changes to the page tree lock the user's row first, so two moves at once cannot
  create a loop. Save text with `useAutosave()`, and pass what the user started
  from so that another tab is never overwritten unnoticed.
- What saves itself goes to a route with a fixed address (`src/lib/pages/save-page.ts`), never to a
  Server Action: those have another ID after an update, and a tab from before could not save anymore.
- Page text is Tiptap JSON. The server only stores what `parsePageContent()`
  returns. A new block needs an entry in `contentExtensions`, its attributes
  checked there, styles in `.page-content` and an entry in `BLOCK_TYPES`,
  among those of its group.
- A link to a page or task (`pageMention`, `taskMention`) stores its ID, and
  `LinksProvider` has what it shows. `WithPagePreview` around a link to a page shows the
  beginning of it. `pages.linkedPageIds` is written with the text, for "Linked from".
- Menus that open while typing, such as `/` and `[[`, are a `createTypedQuery()` with a
  `SuggestionMenu`.
- A project (`projects`) has a page for its notes, which `projectOfPage()` finds. The name and icon of
  that page only change together with the project (`changeProject()`), and `freePage()` keeps it from
  being renamed, moved or deleted alone. `buildPageTree()` leaves it out, and `/pages/[id]` leads to
  the project. Its view is the board with only its tasks, next to the notes (`PageText`) from
  `beside` on, which is later with more columns (`data-crowded`). Below that, `?show=notes` shows
  them instead.
- What a task waits for is in `task_dependencies`, and every query that lists tasks has both sides of it
  (`dependencies`). It is only written by `saveWaitsFor()` after `lockOrder()`, which refuses a circle.
  What is done or in the trash holds nothing up, but keeps its place in there for when it comes back.
  Whatever completes a task gets the open ones back from the server, for `useWaitingNotice()`. The
  hourglass (`WaitingTag`) is its only mark.
- A task has at most one project (`tasks.projectId`), whatever its list is. One in the notes of a
  project always belongs to that: write it with `toOwnProject()`, which sees to it.
- Deleting a project remembers its tasks for `restoreProject()`, for a day.
- `emptyTrash()` deletes what is in the trash, also for those who let it expire (`user.trashExpires`).
- What is only kept for a while is deleted by `cleanUpAll()`, every hour, never by the next action of a
  user. Insert rows without a limit with `inParts()`.
- Images and files of pages and tasks are in `files`, in the database, so that a backup has them. A block only
  stores the ID and what it takes to show it. Several pages, versions and templates can have the same file, so
  never copy or delete one with a page. `file_ids`, which PostgreSQL derives from the content, says
  which ones are used, as `tasks.files` does, and `deleteUnusedFiles()` deletes the others after a week.
- The cover of a page (`pages.coverId`) is one of its `files` too, always an image of the same user.
  `usePageCover()` changes it, and `PageHeader` shows it. In Markdown, it is `cover` above the title.
  The notes of a project have none.
- How a page is shown (`isWide`, `isLocked`) is no edit of it, and in Markdown above its title too. A
  locked page is `PageContent` instead of the editor, and the server refuses its text from tabs that
  are still open (`LOCKED`). Whatever takes the editor away waits for `settleSaves()` first.
- What is found in a page is marked by decorations (`Find`, `src/lib/editor/find.ts`), and `FindBar` only
  sends it transactions. How long a page is comes from the editor while it is open (`useWordCount()`).
- How the text of a page was before is in `page_versions`. `savePageContent()` keeps it now and then
  (`isWorthKeeping()`), and `deleteOldVersions()` thins it out. Whatever else replaces the text of a
  page that has one calls `keepVersion()` first. A version is shown by `PageText` with `readOnly`.
- Whether a file is an image is decided by its bytes (`getImageType()`), never by its name or what the
  browser says. Only those are shown (`/api/files/[id]`); everything else is only saved.
- A file is in the document once the server has it. Until then, `UploadPlaces` shows where it will be.
  Send it with `uploadFile()`, and make its block with `toFileBlock()`.
- An export has the files that a text uses in `files/` (`createFilePaths()`), and is sent while it is
  written (`toArchiveResponse()`), since they can take 500 MB. An import leaves a placeholder where a
  file belongs (`PlannedFile`), and only reads and sends those that a page links to
  (`addPlannedFiles()`).
- The note of a day is a page with `pages.day`. `openDayNote()` creates it only when it is
  opened, `buildPageTree()` leaves it out, and a small sheet (`DayNoteMark`) marks its day.
  An import knows it by its place in an export (`pages/Days/2026-12-24.md`).
- `src/lib/markdown` writes a page as Markdown and reads it again. A new block or mark needs
  both directions and an entry in `markdown.test.ts`. `createArchive()` puts everything a
  user has into files; what is new in the schema belongs there too. `planImport()` makes a
  page tree of files in the browser, never on the server, which some Markdown would keep
  busy for minutes. `parseNewImport()` checks it there.
- Whatever an import cannot take over is `Lost`, one of the kinds in `LOST`, and the user gets a list of it
  (`ImportReportProvider`). Never leave something out without saying so.
- An export can be imported again: `planData()` reads its JSON files, whose entries refer to each
  other by ID or by the path of a page. Whatever is new in a task or project belongs into both, and
  the test "brings back everything that an export has" (`src/db/files/import.test.ts`) must fill it in.
  The text of a page only has its tasks as to-dos, which `placeTasks()` finds by their line
  (`toTaskLine()`).
- `mapContent()` changes the blocks of a page one by one, for copies and templates. A
  template (`src/lib/pages/templates.ts`) has tasks without an ID, which are only text.
- A table is changed only by the pure functions in `src/lib/editor/table.ts`, which say
  where each cell came from, so that `applyTableChange()` can let it slide. A cell only
  has text: an input rule that adds a block must check `isInTable()`. The table has the widths of its
  columns (`widths`, null until the user changes one), and each cell where its text is (`align`),
  which is always the same in a column (`alignColumn()`).
- Columns (`columns` with a `column` for each, `src/lib/editor/columns.ts`) are only in the page itself,
  never in another block, and one alone takes itself apart. What finds or moves a block by the pointer
  needs the place in both directions (`findBlockNear()`, `pickDropPlace()`). In Markdown, they are
  between the comments `COLUMNS`.
- A link shown as a card (`linkCard`) asks `/api/link-preview` for its title while that is null. The
  address comes from the user, so the server only connects through `readPublicPage()`, which refuses
  whatever is not on the internet. Never fetch such an address in any other way.
- An image is enlarged with `ImageViewer`, wherever it is.
- The colors of code are decorations (`CodeColors`, `StaticCode`) and never stored. A
  language is loaded when a page has it. Add one in `LANGUAGES` and `LOADERS`.
- The editor is destroyed while Next.js hides the page. What reads its view checks
  `isDestroyed` first, and what comes back from the server may find it gone (`onAdded`).
- An attribute that `CHECKS` refuses keeps the whole page from being saved, so `parseHTML`
  must turn what other sites put into the clipboard into something it takes.
- What a toggle hides must never have the cursor in it: `reveal()` unfolds it then.
  `getBlocks()` and the outline leave hidden blocks out.
- A task block only stores the ID that `tasks.blockId` refers to; everything else
  is in the task. Saving the page deletes or restores tasks to match its blocks.
- The command menu (`CommandMenu`) finds names in the browser and asks `/api/search` for
  the rest. New views, lists of things and actions belong there too. What can be done
  with a task or page is one level deeper, in `task-actions.tsx` and `page-actions.tsx`. What the
  user opened or chose is remembered for all devices with `rememberRecent()`, in `recent_items`.
- After an update, `WhatsNew` shows what the changelog says about the version, once per
  user (`user.seenRelease`). It takes the titles of pull requests from there, which
  follow the best practices for Git and are not written for the user. `/api/release` is
  fixed by the build and also tells an old tab to reload.
- Every shortcut is listed in `src/lib/shortcuts.ts`, which `?` shows. Change it there
  together with the code. Show a key with `Keys`.
- The status of a task is its column on the board: `getColumn()` derives it from
  `completedAt` and `statusId`. The user's own `statuses` are between "To do" (`null`) and
  "Done", which are always there. Pass on what `listColumns()` returns, and ask
  `isInProgress()` instead of comparing with one of them. Both ends can have another name
  (`user.todoTitle`, `user.doneTitle`), so never write "To do" or "Done" for a column. Change it with `moveOnBoardAction()`; `placeTask()` keeps
  the order. A list is the same board with only its tasks.
- The filter of the board is in the address, read by `parseFilter()`. The board has all of
  its tasks and filters them in the browser.
- How the cards of all boards are sorted and grouped (`Arrangement`) is a setting of the device in cookies.
  `arrangeTasks()` puts them into groups, and `position` stays the order that the user gave them, which
  nothing may change while they are arranged. "Done" never is.
- A column can have a limit, which only says so, and be folded into a strip (`data-unfold`), whose
  cards are still in the page, hidden. Ask `checkVisibility()` before one of them gets the focus.
- The menu of a card, page or list also opens with the right button of the mouse
  (`useContextMenu()`). In the sidebar, one menu is there for all rows.
- The steps of a task are in `tasks.steps`, which `parseSteps()` checks. Only
  `setStepDone()` changes one of them alone.
- The notes of a task (`tasks.notes`) are a small part of what a page can have, as JSON in the same
  form. `parseNotes()` checks them without the editor, since the board also needs it, and `TaskNotes`
  shows them. The editor (`NotesEditor`) is only loaded once a task is open.
- The files of a task (`tasks.files`) have what it takes to show them. Of what a client sends, only the
  IDs count: `toOwnFiles()` puts what is stored in their place.
- Start whatever the server does with `useServerChange()` instead of `useTransition()`. A
  form or dialog shows `describeFailure()` itself. Anything else would replace the whole
  view when the connection is lost, together with what was typed.
- What can be undone calls `offerUndo(null)` before it asks the server and offers it after
  that, so that "Undo" is never about what was done before.
- Change several tasks with `changeTasksAction()`. It returns how they were, which
  `restoreTasksAction()` puts back. `SelectionBar` offers it for the selected cards.
- Move tasks to another date with `useMoveTasks()`, which offers to undo it and keeps
  the series of a repeating task. `updateTask()` starts a new one.
- How a task repeats is one text such as `weekly:2:1,4`, described in `src/lib/dates/repeat.ts`.
  Read it with `readRepeat()` and write it with `toRepeat()`, which has one text for each
  rule. A date that the rule allows comes from `getFirstDate()`.
- A row that has the focus gives it to the next one when it leaves (`useKeptFocus()`, and
  `keepFocus()` on the board). The copy that fades out is `inert`: leave it out when
  looking for a row.
- A click on a task opens `TaskDialog`, wherever `TaskItem` shows it. Both dialogs share
  `TaskFields`: what is written on the left, and its details on the right. Each detail is a row
  (`detailRowClass`) with a label and a value, which is "None" and stays at its place while nothing
  is chosen. A phone leaves out the rare ones (`Rare`) until "More details".
- The code of a dialog is no part of the view: it comes once that is there (`lazyDialog()`). Use the
  dialogs from `src/components/shared/dialogs.ts`, and add a new one there. Never import something from
  the editor (`src/lib/editor` with Tiptap) into what every view has.
- A dialog that only asks for a name, or for a name and a few details, has a `TitleInput` below a
  quiet title (`titleQuiet`), and the same rows for the details. Those with a password have
  ordinary fields.
- New tasks are added in `NewTaskDialog`, which opens from anywhere with `useNewTask()`.
- Sign in and register through the `/api/auth` route, never through `auth.api` in a Server
  Action, because only the route is rate limited. The same goes for whatever else takes a
  password. The token of a session never leaves the server: `listDevices()` gives its ID.
- Add tests for new logic. Database tests only use `TEST_DATABASE_URL`.
- An end-to-end test is for what only shows in a browser, such as dragging, focus and saving.
  `userTest` starts each one with a new user. Find things by their role and name, and wait
  for what the user would see, never for a time.
- Add a dependency only when it makes the result clearly better. It must be maintained
  and have a free license such as MIT, and the pull request says why it is needed.
- Use Conventional Commits, for example `feat: add task list`.
- release-please sets the version and writes `CHANGELOG.md` from the pull request
  titles. Never edit either by hand, and never create tags.
- Work on feature branches and merge through squashed pull requests.
- This repository is public: never commit secrets, `.env` files or personal data.
