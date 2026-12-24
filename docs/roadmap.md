# Roadmap

What comes next, in the order to build it. Each item says when it is done.

## Start

The computer needs the setup from the `README.md`, a running Docker and a `gh` that is
signed in. Then paste this into Claude Code, in the folder of the repository:

```text
/goal Every item in docs/roadmap.md is built, ticked and merged into main, or skipped with a reason. Follow "How to work" in that file and CLAUDE.md, and read both again at the start of each phase and after the conversation was summarized. If the round was interrupted, continue with the first open item.

Above all, it has to be beautiful. Stratum should feel refined, calm and unmistakably its own, and never like a template. Animations are clearly noticeable, smooth and satisfying, but never loud. Look at every visible change in the browser, in light and dark mode, on desktop and at 320 px, criticize it like a demanding designer, and improve it until you would be proud to show it. An item is not done just because it works.

You may do this without asking me: what "How to work" allows, push feature branches, open pull requests with the template of the repository, wait for CI, and squash-merge your own pull requests into main once CI passed. If a question comes up, decide, and write it under "Decisions".

Never push to main directly, never force-push, never bypass a check, and never merge the release pull request or create a tag. Nothing that costs money or needs an external account. No secrets in the repository. Leave other accounts in the database and pull requests that are not yours alone. Migrations must work with the last released version and lose no data.

Show in the conversation, for each item: the output of the checks, what was seen in the browser and improved, and the merged pull request. At the end show: the open items of docs/roadmap.md (only skipped ones with a reason), the output of pnpm lint, pnpm format:check, pnpm test and pnpm build on an up-to-date main, a successful CI run of the latest commit on main, no open pull request of yours, and a clean git status.
```

## How to work

- Build one item at a time, in this order. Small items of the same kind may share a
  pull request.
- For each item:
  1. Start a feature branch from a freshly fetched `origin/main`.
  2. Build it and tick it here in the same pull request.
  3. Read the whole diff once more, as a reviewer would, and fix what you find.
  4. Push, and open a pull request that follows the template. Its title becomes the
     line in the changelog, so it says what is new for the user. Tick only the checks
     that were really done.
  5. Wait until CI passed, then squash-merge it. If CI fails, fix the cause.
- At the end of each phase, check that CI also passed on `main` before going on.
- The pull request of release-please stays open. Merging it is the release, which is
  not part of this round.
- `CLAUDE.md` applies, above all its rules for design, queries and migrations. All
  migrations of the round must work with the last released version, since they are
  deployed together.
- A new package is fine when it makes the result better. Choose a maintained one with a
  free license such as MIT, and say in the pull request why.
- Tests change when the behavior does, and never to hide a bug.
- The design, its rules in `CLAUDE.md`, earlier decisions and the items here may change
  if the result is better. An item that cannot be built well is skipped: leave it
  unticked and write the reason below it.
- Where something is left open, decide, and write it down under "Decisions".
- An item is done when:
  - its logic has tests,
  - `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm build` pass,
  - it was looked at in the browser in light and dark mode, on desktop, at 320 px and by
    keyboard, and improved until it is good enough to be proud of,
  - `README.md` and `CLAUDE.md` describe it where they need to.
- If no development server is running, start one. For the browser, create a demo
  account with a random password on the local database, and delete it at the end of
  each phase. Leave all other accounts alone.

## 1. Motion

Motion shows where something came from and where it went. It answers an action, is
short, never blocks the next click, and is gone with reduced motion. Nothing moves on
its own, and nothing bounces for show.

- [x] **Foundation:** durations and easings are theme tokens, and everything that moves
      uses them. The rule for reduced motion also covers `::view-transition-*`.
- [x] **Between views:** the content changes with a short transition while the sidebar
      stays still. The mark of the current view in the sidebar glides to the next one.
- [x] **Cards on the board:** a card glides to its new place when it is moved, by menu,
      keyboard or drag, and the others make room. Adding, deleting and undoing are
      shown the same way.
- [x] **Dragging:** the column opens a gap where the card will land, and the card
      settles into it.
- [x] **Checking off:** the circle fills, the check mark is drawn and a line runs
      through the title. Then the card leaves. It feels good, but takes no longer than
      half a second.
- [x] **Opening a task:** the card grows into the dialog, and the dialog returns to the
      card, also after the task moved to another column.
- [x] **The week:** another week slides in from its direction. A task moved to another
      day travels to that strip, whose circle appears when it arrives.
- [x] **Small things:** dialogs, menus, popovers and the undo message share one way to
      appear and to leave. The page tree unfolds, and counts roll to their new number.
- [x] **Pages:** a block that was moved settles into its place, a new one opens its
      room, and a checked item draws its line.

## 2. Look

Calm, precise and its own. Weekday colors keep their meaning, and everything else
stays neutral. Depth, type and spacing do the work.

- [x] **Cards:** a clear order of title, date and details, with less weight on what
      matters less. Long titles, notes and many details still look tidy.
- [x] **Head of the board:** the date of today and one line that says what is due and
      what is overdue. The board starts with the day, not with a label.
- [x] **Columns:** "Doing" stands out quietly as the place of attention, and "Done"
      steps back. Empty columns say what belongs there.
- [x] **Pages:** better rhythm of headings, lists, quotes, callouts and code. The icon
      and the title form one head.
- [x] **Outline:** a long page shows its headings at the side on wide screens, marks the
      current one and jumps to a click.
- [x] **Completed:** a timeline by day with the number of tasks, in the color of the
      day.
- [x] **Empty views:** each has its own small drawing, made of the strips and sheets of
      the app, which works in both themes.
- [x] **On a phone:** a bar at the bottom leads to board, week, search and new task.
      Dialogs come from the bottom and close with a swipe.
- [x] **Sign-in and registration:** the first look is as good as the app itself.
- [x] **Settings:** one view for the theme, the density of cards (comfortable or
      compact), the view to start with and the account.

## 3. Tasks

- [x] **Subtasks:** a task has steps, which are added, checked, sorted and removed in
      its dialog. The card shows "2 of 5". The next task of a repeating one starts with
      all steps open.
- [x] **Board by keyboard:** arrow keys go from card to card, `1`, `2` and `3` set the
      status, Enter opens a card, and a shortcut moves it up and down.
- [x] **Lists in quick add:** "Call Anna tomorrow #Work" sets the date and the list, in
      the dialog, in the command menu and in pages. "no date" leaves out the date.
- [x] **Several tasks at once:** select cards with a modifier key or in a mode on
      phones, then change status, date or list, or delete them. One undo takes all of
      it back.
- [x] **Filter:** the board shows only certain lists, only what is due or only what is
      overdue. The filter is in the address.
- [x] **Month:** a third view with one cell per day. A task can be dragged to another
      day, and a day leads to its week. Tasks without a date do not appear.
- [x] **Review of the week:** what got done on each day, what was left over and what
      comes next, with one click to move the rest.
- [x] **Duplicate a task:** from its menu, with notes, list and steps.

## 4. Pages

- [x] **Links between pages:** `[[` finds a page and links to it. The link shows the
      current icon and title, also after renaming, and says so if the page is in the
      trash.
- [x] **Linked from:** a page lists the pages that link to it.
- [x] **Links to tasks:** a page can mention a task that exists. It shows the status and
      opens the task dialog.
- [x] **Toggle block:** a line that folds and unfolds the blocks inside it. It is found
      with `/` and by the search.
- [x] **Duplicate a page:** with the pages inside it. Its tasks become new, open tasks.
- [x] **Templates:** a page can be saved as a template, and a new page can start from
      one. Three simple ones are there from the start.
- [x] **Note of the day:** each day of the week can have one page, opened from its
      strip.
- [x] **Tables:** a block with rows and columns, which are added, moved and removed by
      mouse, keyboard and on a phone. A wide table scrolls inside the page.
- [x] **Colored code:** a code block has a language and shows it in quiet colors that fit
      both themes.

## 5. Navigation

- [x] **Command menu:** it also changes the status and the date of a found task, moves
      pages and switches the theme. Recent things come first.
- [x] **All shortcuts:** `?` shows them, grouped by view, and only those that exist.
- [x] **Go to a view:** `g` followed by a letter opens board, week, month and pages.
- [x] **Preview of links:** resting on a link to a page shows its beginning. It also
      works by keyboard focus.

## 6. Data and account

- [x] **Export:** one page as Markdown, and everything as an archive with the pages in
      folders and the tasks as Markdown and JSON.
- [x] **Import:** Markdown files become pages. Only blocks that exist are used, checked
      by `parsePageContent()`.
- [x] **Account:** change the name, see and sign out other devices, and delete the
      account with all its data after entering the password.

## 7. Finish

- [x] **Accessibility:** every view and dialog is checked for names, order, focus,
      contrast and announcements, and what was found is fixed.
- [x] **Speed:** no view loads code or data it does not show, and slow queries have an
      index. Measured before and after with a large demo account.
- [x] **One look:** all views next to each other in both themes and at 320 px, with the
      differences in spacing, type and motion removed.
- [x] **Review:** all changes since the start of the round are read once more for bugs,
      missing `userId` filters, unchecked input and duplicated code, and what was found
      is fixed.

## Not in this round

- Images and files, databases with properties, sharing and editing together: not
  planned for now, see `CLAUDE.md`.
- Installing Stratum as an app, tasks as a calendar feed, and earlier versions of a
  page: dropped during the round, because they are not wanted.
- A last check of the migrations and the release pull request as an item of its own:
  dropped during the round.
- A forgotten password and reminders: they need an email or push service to be chosen
  first.

## Decisions

- Motion has three durations: `quick` for a press, `calm` for what appears or leaves,
  and `travel` for what goes from one place to another. More would look like chance.
- Going to another view is animated, and going back with the browser is not: it shows
  the view as it was left, also how far it was scrolled.
- Tasks are dragged with pointer events instead of the drag and drop of HTML, which has
  a picture that cannot settle and does not work with a finger. A finger holds a card
  for a moment to drag it.
- A task has one circle in the week: the dot on the strip of its day and the checkbox in
  the open day are the same thing, and go from one to the other.
- Motion that follows the layout is a small engine of our own (`src/lib/glide.ts`)
  instead of a package: it only needs to compare places before and after a change.
- Tables and colored code are part of the round, since new packages are fine now.
- The theme, the density of cards and the first view belong to the device and not to the
  account: a phone can start with the week and a desktop with the board.
- The board has its own address, `/board`. `/` leads to the view the user starts with, so
  that "Board" always means the board.
- The parts of a task are called steps. Checking one is saved at once, since it is doing
  and not editing, while a changed text waits for "Save". Doing the last step does not
  complete the task.
- While the name of a list is typed after `#`, the first one that fits already counts, so
  `Enter` never has to wait for the whole name. In the dialog, the ones that fit are shown.
- When a date is picked in the dialog of a new task, a typed "every week" moves from the
  title to the repetition. It is still meant, but the title is not searched any more.
- While cards are selected, every click selects, their circles show it instead of the
  status, and they cannot be dragged. Several tasks moved to another column come first in
  it, so undoing it does not have to touch the others.
- The filter of the board is not kept when the user leaves it, since a board that hides
  something should never be a surprise. "Due" leaves out what is done.
- The month is made of the strips of the week, each going on through all of its weeks. A
  click on a day leads to its week, and one on a task opens it. On small screens, a day
  shows a dot for each open task, and tasks are moved in the week. A task cannot be
  dragged to a day in the past, as in the week.
- The review of a week is at `/week/review`. What is still open this week goes to the next
  Monday with one click, and what is left of an earlier week to today. Tasks without a
  date count as done there too, but are never left over.
- The copy of a task is still to do, with its steps open, and lies below the task. It does
  not repeat, since two series of the same task are rarely meant, and it is not in the
  page of the task. A date in the past becomes today.
- A link to a page stores its ID, and the title it had when the page is gone for good. The
  search finds pages by their own title, not by links to them. `[[` also offers to create
  the page, inside the one that links to it.
- `[[` finds pages and tasks in one menu. A link to a task can complete it, but belongs to
  the text: removing the link does not delete the task, unlike removing a task block.
- The title of a toggle is its first block, also a heading, so that whole sections fold.
  Whether it is open is saved with the page, but cannot be undone. `>>` starts one, since
  `>` is a quote. Its blocks can be moved in and out one by one, unlike those of a callout.
- The copy of a page opens at once and is called "(copy)". Its tasks follow the same rules
  as the copy of a task, and links between the copied pages lead to the copies. Checklists
  stay as they are. Undoing moves the copy to the trash, since it may have been changed.
- A template is a copy of a page and not a page itself, so its tasks are only text and
  never on the board. They become tasks without a date once a page starts from it. Saving
  a page with the same title again replaces the template.
- An empty page offers its templates. There is no separate view to manage them.
- The note of a day is a page like any other, but it is not in the sidebar, which would
  fill up with dates. The week, the month, the search and links lead to it. An empty one
  counts as none. In the trash it still belongs to its day, until that day gets another.
- A cell of a table only has text, and cells are never joined: lists or tasks in it would
  need a page of their own. What is pasted into it becomes lines of text. The header is
  always the first row, also after another one was moved there.
- The keys that move a block move the row or column inside a table, and at its edge the
  whole table.
- Code has only four colors and a gray one for comments, about half as strong as those of
  the days, so that no one takes them for a day. A language is never guessed: it is chosen,
  or typed after the three backticks.
- In the command menu, the right arrow key shows what can be done with a task or page,
  one level deeper, and `Esc` leads back one level. A date is typed as in a new task.
  What is recent is remembered in the browser only, also views and commands, but a name
  that starts with what was typed still comes first.
- There is no view of all pages, so `g` and `p` open the page that was open last, and
  pressing it again leads back to the one before. Someone who waits after `g` sees the
  letters.
- The preview of a link is the page itself as a small sheet, not an excerpt of its text.
  It appears once it is loaded, so it never shows that it loads. In the editor, a link
  that is selected with the arrow keys counts as having the focus. A touch opens the page.
- An export has the pages inside a page in a folder next to its file, links between them
  as relative links, and the notes of days by their date. What is in the trash stays out.
  Tasks are written where they are in a page, and once more together, since most of them
  are in no page. There is no format of its own: everything can be read without Stratum.
- Files, folders and archives can be imported, up to 500 files with 5 MB of text. The
  browser makes pages of them, since some Markdown takes very long to read, and the
  server only checks the result. The page
  next to a folder with its name gets what is in it, and links between the files become
  links between the pages. To-dos become checklists and not tasks, so that importing old
  notes does not fill the board. What does not exist here keeps its text, and an image
  becomes a link to it. Undoing moves the new pages to the trash.
- The email of an account cannot be changed, since no email can be sent to confirm it. A
  device is named after its browser and system and by the day it was used last, without its
  address. Deleting the account always takes the password, also right after signing in, and
  is not delayed: there is an export for those who want to keep something.
- A day that is over or in another month has a lighter number, not a faded one, which could
  not be read. What is moved with the keyboard is said by a screen reader with its new
  place.
- The search reads the text of all pages of a user, which takes about 50 ms for 1500 long
  ones. An index for parts of words would need an extension of PostgreSQL, which not every
  server allows, so there is none.
- A page starts at the same line as every other view, and the room of the scrollbar is
  always kept, so that nothing jumps to the side from one view to the next.
