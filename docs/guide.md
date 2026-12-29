# Guide

What you can do in Stratum, view by view. On Windows and Linux, `Cmd` is `Ctrl`.

- [Getting around](#getting-around)
- [Pages](#pages)
- [Writing](#writing)
- [Tasks](#tasks)
- [Board](#board)
- [Projects](#projects)
- [Week, month and year](#week-month-and-year)
- [Completed](#completed)
- [Search and commands](#search-and-commands)
- [Shortcuts](#shortcuts)
- [Profile and settings](#profile-and-settings)
- [Your data](#your-data)

## Getting around

The sidebar leads to every view. The button at its top or `Cmd+B` collapses it to its icons, which
leaves more room for the view, and brings it back. A click on "Favorites", "Pages" or "Lists" folds
only that part, and so does the arrow next to "Projects". All of this stays that way on this device.
"Sign out" is at its bottom, and first waits until everything you wrote is saved.

On a phone, a bar at the bottom leads to the board, the calendar, a new task, the search and the sidebar,
which slides in from the left and leaves with a swipe.

The app opens with the board, unless the settings say otherwise. It follows the light or dark mode
of the system. The settings and `Cmd K` switch between the two, or go back to the system.

## Pages

Pages have a title and an icon and can contain any number of other pages. The sidebar shows them as
a tree, where they can be dragged to another place. The menu next to each page does the same by
keyboard and on a phone.

- **Folders** keep pages together. A folder has a name but no text, and can contain pages and other
  folders. A click on it in the sidebar folds it, and "Open" in its menu shows what is inside, with
  the last edit next to each page.
- **About a page:** the menu at the top says when it was created and last edited, how many words it
  has and how long it takes to read. In a wide window, that is in a column next to the text, together with the open tasks, the headings, the pages
  inside and the pages that link to it.
- **Cover:** "Add cover" above the title, or in the menu at the top, puts an image above a page or
  folder: a JPEG, PNG, WebP or GIF. It shows its middle. The menu also changes or removes it. A copy of
  a page has it too, a template does not.
- **Width and lock:** "Full width" in the menu at the top lets the text take all of the window. The
  column next to it only stays where there is room for both. "Lock"
  keeps a page from being changed by accident, until "Unlock" there or next to the star. The tasks in it
  can still be done.
- **Favorites:** pages marked with the star also appear under "Favorites".
- **Templates:** an empty page can start from one of three that are there, or from any page that was
  saved with "Save as template" in its menu. Three of them are offered by their names, your own first,
  and "All templates" shows what is in each.
- **Duplicate** copies a page with the pages inside it. Its tasks become new, open tasks, and its
  images and files take no more room than before.
- **Copy link** copies the address of a page.
- **Trash:** deleted pages and tasks stay there, at the bottom of the sidebar, until they are restored or deleted for good, one by
  one or all at once with "Empty trash". With "Delete after 30 days", that happens on its own to what has been
  there for so long.

## Writing

The text of a page consists of blocks: headings, lists, checklists, tasks, toggles, tables, quotes,
callouts, columns, images, files, code, dividers and the contents of the page. Press `/` for the list
of blocks, or type the usual Markdown, such as `#`, `-`, `[ ]` or `>`. Selecting text shows the formatting, which also underlines and highlights.
`==text==` highlights as well.

While you type, `->` becomes →, `<-` ←, `<->` ↔, `...` … and `--` between two words –, but not in
code. `Backspace` right after it brings back what you typed.

The handle next to a block drags it to another place, and a click on it opens a menu. By keyboard,
`Alt+Shift+↑/↓` moves the block, `Cmd+/` opens its menu and `Alt+F10` leads to the formatting.

- **Toggles:** `Cmd+Enter` folds or unfolds one, and `Tab` moves the line below one into it.
- **Tables:** `Tab` leads to the next cell and adds a row after the last one. The handles at the edge
  move a row or column and open a menu for it, and the "+" next to it adds one. By keyboard,
  `Alt+Shift` with an arrow and `Cmd+/` do the same. Dragging the line at the end of a column changes
  its width. The menu does that too, puts the text of a column to the left, the center or the right,
  and lets all columns fit the page again.
- **Columns:** `/2 columns` puts what follows next to the current line. Drag blocks from one into
  another. The menu of a block in them adds a column, up to four, or puts everything below each other
  again. `Backspace` in an empty column removes it. Where there is little room, such as on a phone, the
  columns are below each other.
- **Link cards:** put the cursor into a web link and press "Show as card" next to it. The card has the
  title and the description of the page behind it, which the server asks for once. A link that has its
  line for itself becomes the card, and otherwise the card comes below. The menu of the block turns it
  into a link again, and `Enter` opens a selected one.
- **Contents:** `/contents` lists the headings of the page, and each of them leads there.
- **Images and files:** choose them with `/image` or `/file`, drop them on the page, or paste them. An
  image has a description for those who cannot see it, a caption below it, and takes 25, 50, 75 or
  100 % of the width. A double click shows it as large as the window allows. By keyboard, `Enter` on a
  selected image leads to all of this and `Space` enlarges it, while `Enter` saves a selected file. JPEG, PNG, WebP and
  GIF are shown as images. Anything else, also SVG, is a file to save, with its name and size.
- **Code** is shown in the colors of its language, which is chosen at its corner or typed as in
  ` ```ts `. `Tab` indents it.

**Find and replace:** `Cmd+F` in the text, or the menu of the page, looks for words in it. `Enter` goes
to the next match and `Shift+Enter` to the one before, also where a toggle hides it. "Replace" changes
one and "All" every one, which `Cmd+Z` undoes. The titles of tasks are not searched. Pressing `Cmd+F`
once more opens the search of the browser.

**Links:** type `[[` and a name to link to a task or another page, or to create the page. The link
always shows the current title, and that of a task also completes and opens it. While the pointer
rests on a link to a page, or the link is selected, the beginning of the page appears next to it. A
page also lists which pages link to it.

A file can take up to 10 MB, and all files of an account up to 500 MB. The profile shows how much that
is. A file that is not in any page anymore, not even in one in the trash or in an earlier version, is
deleted after a week, so that "Undo" can bring it back until then.

**Saving:** changes save themselves, and the corner says when that was. If a page was changed
somewhere else in the meantime, Stratum asks which version to keep.

What is not saved yet is kept in the open tab, which says why and tries again: without a connection,
after signing out, after an update of Stratum and while the page is in the trash. A page that got too
long is saved again once it is shorter.

**Earlier versions** in the menu of a page show how its text was before. While you write, Stratum keeps
it about every ten minutes, and always before much of it goes at once. Each version says when the
page was like that and how many words it had, and the arrows lead from one to the next.

- "Restore" brings the text back, with the tasks that were deleted with it. A task is as it is now, also
  in an earlier version, and one that was deleted for good is left out. The title stays as it is.
- What the page had until then becomes a version too, so nothing is lost, and "Undo" takes it back.
- All versions stay for a week. After that, the last one of each day stays, until it is 30 days old.
- The versions of the notes of a project are in the menu of the project.

## Tasks

Press `n` to start typing a new task. `#` and the name of a list puts the task there, as in
"Call Anna #Work", and `!high`, `!medium` or `!low` gives it a priority. `Tab` completes what was
started. This works wherever a task can be typed.

A click on a task opens it in a dialog, which looks like the one for a new task: its title, notes,
steps and files are on the left, and its status, date, time, repetition, priority, list and project on the
right, each at a place of its own. On a phone they are below each other, and "More details" shows
those that are needed less often. Changes apply with "Save", and `Esc` discards
them. Only what you changed is saved, and if that was changed somewhere else in the meantime, Stratum
says so first. Below the details, it says when the task was created, last edited and completed.

- **Notes** can have bold, italic and crossed out text, code, links and lists. Select the text for the
  buttons, or type the usual Markdown, such as `**bold**` or `- ` at the start of a line.
- **Files:** "Add a file" takes up to 20 images and files, which can also be dropped on the dialog or
  pasted. An image opens in full size, and everything else is saved. A paper clip on the card says how
  many there are. The search finds them by their name, and copies of the task have them too.

### Dates and times

A task needs no date, and starts without one until you pick it from the calendar. "Today",
"Tomorrow" and "Monday" above it are one click. Only in the week, a new task is for the open day.
"No date" in the dialog or menu takes the date away again. Such a task is on the board, in lists, in
its page and in the search, but not in the week or the month.

A task with a date can have a time, such as 14:30. Without a date, picking a time makes it one of
today. It then comes before the others of its day, in the order of the clock, and keeps the time
when it moves to another day or repeats. It is not overdue before the day is over.

### Repeating tasks

A task can repeat every day, weekday, week, month or year. "Custom…" makes it every so many of them,
on several weekdays or on the last day of the month. Repeating tasks always have a date.

Completing one creates it again for its next date. Moving one keeps the dates of the others: a task
for every Monday stays on Mondays. Changing its date in the dialog starts a new series instead.
Reopening a completed one takes the next one away again, or to the trash if you have edited that.

### Priority

A task can have a low, medium or high priority, which shows as a pile of one, two or three layers. It
starts with none. The dialog and the menu of a task change it, as do the bar for selected cards and
`Cmd K`. On a day, tasks with a higher priority come first, after those with a time. The board keeps
the order that you gave it, and can show only certain priorities.

### Steps

A task can have steps, and its card shows how many are done. `Enter` adds the next step and
`Backspace` removes an empty one. Pasting a list adds one for each line. `Alt+↑/↓` moves a step, as
does the handle next to it. Checking a step saves it at once. The next task of a repeating one
starts with all steps open. There is room for 50 steps, and those that do not fit are left out with
a hint.

### Waiting for other tasks

"Waits for" in the dialog of a task finds the tasks that have to be done first. The dialog lists
them, and on the other side what the task is needed for. A task that still waits has an hourglass on
the board, in the week and in its project.

It can be done anyway: Stratum only says what it still waits for, and "Undo" opens it again. What is
done or deleted holds nothing up. Two tasks can never wait for each other, not even by way of others,
so the search leaves out what would lead to that. Copies and the next task of a series wait for
nothing.

### Tasks in a page

A task in a page is a full task. It also appears in the other views, with a link to its page.
Removing it from the page deletes it, and undoing that brings it back. A checklist is for things
that need neither a date nor a status.

## Board

The columns show the status of each task: "To do", "Doing" and "Done". Drag a task to another
column, or up and down to put what matters most at the top. "Done" goes back seven days, and in a project says how many were done earlier. Above the
board is the date of today, and only the tasks that are due today have its color. On a phone, the
board shows one column at a time.

- **Lists:** a list such as "Home" or "Work" is a board with only its tasks. A click on the icon next
  to its name changes it. In the sidebar, drag the lists into your own order, or move the one that
  has the focus with `Alt` and an arrow.
- **Statuses** are up to you. `+` next to the last column adds one, such as "Waiting" or "Review". The
  menu at the top of a column renames it, moves it or deletes it, which puts its tasks back into
  "To do". The first and the last column can have another name, but always stay: new tasks start in
  one, and completed ones end in the other. There is room for eight columns, and all lists share
  them.
- **Fold** in the menu of a column makes it a strip, which still takes cards. A click opens it again.
- **Limit** in the same menu says how many tasks should be in a column at once. Next to its name is how many
  there are then, such as "3 / 5", which stands out once there are more. It never keeps you from
  adding one, and the boards of lists and projects do not show it.
- **In other views,** a task that is neither to do nor done has a dot in its circle, with the name of
  the status next to it. The menu next to a task changes its status everywhere, also by keyboard and
  on a phone. Checking a task off moves it to "Done".
- **Filter** (`f`) shows only certain lists, projects or priorities, only what is due today or this week,
  what is overdue, what has no date or what waits for another task. A click on "2 due today" or "1 overdue" above the board does the same. The filter is in the address, so it
  can be a bookmark.
- **Sort** puts the cards of each column in order by their date, priority, list or project, and into
  groups by one of these. That is for all boards on this device. Your own order comes back with "Your own
  order", and until then, cards only move from one column to another. "Done" always starts with what was
  completed last.
- **With the right button of the mouse,** the menu of a card opens where the pointer is. So does the one of
  a page or list in the sidebar.
- **Several tasks at once:** select their cards with `Cmd` and a click, with `x`, or with "Select" in
  the menu of a card. `Shift` selects everything in between, with a click or `↑/↓`. While something
  is selected, a click on any other card adds it, and a bar at the bottom changes the status, date,
  priority, list or project of all of them or deletes them. One "Undo" takes it back.

## Projects

A project is for what takes more than one day, such as moving house. "Projects" in the sidebar lists
all of them, with how many of their tasks are done and until when they last, and those that are not
completed are right below it. A click on "Completed" folds those that are, which stays that way on
this device. "New project" there or in `Cmd K` asks for a name and, if you like,
for an icon, a start and an end.

The view of a project has everything about it in one place:

- **The board** with only its tasks. A task added here belongs to the project. Anywhere else, the
  dialog of a task says which project it belongs to, and the bar for selected tasks adds several at
  once. That does not depend on its list: a task can have both, but only one project.
- **The notes** next to the board are a page like any other, with all of its blocks and pages inside.
  Where there is no room for them next to all of the columns, "Notes" switches between them. A task that is written into
  the notes belongs to the project for as long as it is there.
- **The menu** next to the name changes the name, the icon and the dates, completes the project or
  deletes it. Completing it leaves its tasks as they are.

Deleting a project keeps its tasks. Its notes become a page in the sidebar, unless they are empty.
"Undo" brings everything back together.

## Week, month and year

"Calendar" in the sidebar leads to the week. The switch at the top goes from there to the month and
the year, and stays at the date that is shown. `g` `w`, `g` `m` and `g` `y` and the search lead
there from everywhere.

The **week** shows the tasks with a date: seven days, each weekday in its own color, with today in the
strongest one and the days before it in grey. One day is open and lists its tasks. The others are
strips with their tasks in short, or only a circle for each open one where there is less room, and a
click opens them. On a phone, the days that are over share a row above the others.
It starts with today, which also lists what is left over from earlier weeks. The arrows lead to
other weeks, and the number of the week in its year is below the title. Completed tasks stay on the day they were completed.

- Drag a task onto another day to move it, or use its menu in any view. "Left over" moves everything
  from earlier days to today at once. Each move to another day can be undone.
- "Write a note" in the open day creates a page for it. A small sheet marks the days that have one,
  also in the month.
- "Review" looks back on the week: what got done on each day, what is still open and what comes next.
  One click moves the rest to the first day of the next week, or to today for a week that is over.

The **month** shows the same strips with all of its weeks, and their numbers next to them where
there is room. A click on a day opens it in the week, its
"+" adds a task on it, and a task can be dragged to another day. With the keyboard, the arrows go
from day to day, and `Alt` with an arrow moves the task that has the focus. Where the days are too
small for titles, as on a phone, they have a circle for each open task, and a click on a day lists its
tasks below the month.

The **year** shows every day as a thin layer in the color of its weekday, with only today in the
strongest one. A layer is filled by its tasks: a full bar for what is done and an outline for what is
open. It has no titles; resting on a day says how many there are, and a click opens it in the week.
With the keyboard, `↑/↓` go from day to day and `←/→` to the same day of another month.

## Completed

This view lists what got done, day by day: the last 100 tasks, and with "Show more" those before.
"Filter" (`f`) shows only certain lists.

## Search and commands

`Cmd+K` opens the search from anywhere, and so does `/`. It finds pages by their title and text,
tasks by their title, notes and steps, and lists and projects by their name, and jumps to them. What has
the words in its title comes first, then what was edited last. Tasks that are done come after the open ones.

Whatever you type can also become a new page or a task. `→` shows what can be done with a task or
page that was found: change its status, date or priority, or move the page into another one. What you used
last comes first, on whichever device it was. While text in a page is selected, `Cmd+K` adds a link
instead.

## Shortcuts

`?` shows all shortcuts, those of the current view first. The most useful ones:

| Keys                                    | Where      | What they do                                    |
| --------------------------------------- | ---------- | ----------------------------------------------- |
| `Cmd+K` or `/`                          | Everywhere | Search and commands                             |
| `n`                                     | Everywhere | New task                                        |
| `Cmd+B`                                 | Everywhere | Collapse or expand the sidebar                  |
| `g` then `b`, `w`, `m`, `y`, `j` or `p` | Everywhere | Board, week, month, year, projects or last page |
| `↑` `↓` `←` `→`                         | Board      | Go from card to card                            |
| `1` to `8`                              | Board      | Move the card to that column                    |
| `Alt+↑/↓`                               | Board      | Move the card up or down                        |
| `Enter`, `d` or `x`                     | Board      | Open, duplicate or select                       |
| `f`                                     | Board      | Filter                                          |
| `/`                                     | Page       | Insert a block                                  |
| `[[`                                    | Page       | Link to a page or task                          |
| `Alt+Shift+↑/↓`                         | Page       | Move the block                                  |

## Profile and settings

You create an account with your name, email and password and only see your own pages and tasks. Signing in lasts
30 days, or without "Stay signed in" until the browser is closed.

The **profile**, behind the name in the sidebar, is about you: a picture, the first and last name, the
date of birth if you want to say it, the email, the password, the devices that are signed in and all
data to take along. All devices can be signed out there, and the account can be deleted with
everything in it.

The **settings** next to it belong to the device: the theme, how dense the cards are, which view
opens first, whether a week starts on Monday, Sunday or Saturday, and whether times are written with
24 or 12 hours. "About" at their end has the version with what is new in it, the source code and the
shortcuts.

The **admin view**, above the name in the sidebar, is only there for admins. Whoever creates the
first account is one. It says how many accounts there are and how many were added and used in each
of the last twelve weeks, and "Manage accounts" lists them, with when each was last used and how
many pages and tasks it has, but never what is in them. The list finds names and emails, also with
`/`, can show only the admins, who is blocked or who is not signed in, and starts with the newest
account, the last used or by name. An admin can

- add an account, also while registration is closed,
- set a new password for someone who forgot theirs, which signs them out everywhere. Here and for a
  new account, a random one can be generated and copied to pass it on,
- sign someone out everywhere, or block them, so that they cannot sign in until they are unblocked,
- make others admins, or remove them as one, and
- delete an account with everything in it.

A new password, a new admin and deleting need the admin's own password. Nobody can change their own
account there, so there is always an admin left. A log says for a year which admin did what. The
privacy policy and the terms of use are written there too, for everyone to read before they
register. The view also opens or closes the registration for everyone, and shows how the server and
its database are doing.

After an update, a small card says so once, on whichever device comes first, and opens the list of
what is new, with those of earlier versions below. A tab that was open during the update offers to reload.

## Your data

- **Download as Markdown** in the menu of a page saves it as a file, or as an archive if it has images
  or files.
- **Download everything** in the profile saves an archive with all pages in folders, the notes of
  projects in one of their own, the templates, the projects, lists and columns as JSON, and the tasks
  as Markdown and JSON, together with your picture and date of birth. Earlier versions
  and what is in the trash are not in it. The images and files
  of pages and tasks are in the folder `files`, and the pages link to them. In Markdown, the icon,
  the cover, the width and the lock of a page are values above its title, which an import reads again.
- **Import** next to it makes pages of Markdown files, folders and archives, such as those of other
  apps. They can also be dropped into the profile. Images and files that the pages link to come
  along if they are in the same folder or archive. If one cannot be added, its name stays in the page.
  If anything is lost, such as an icon that Stratum does not have or a file that no page links to, a list
  says what it is and where it was.
- An import of such an archive also brings back the projects with their dates and notes, the lists, the
  columns of the board, and the tasks with everything that belongs to them. A task written in a page
  is there again. Everything is added to what is there, so importing twice makes two of each. Only
  a list or column with the same name is used again, and a column that does not fit anymore leaves its
  tasks in the first one. The note of a day is at that day again, or an ordinary page if
  the day already has one. The templates, favorites, your picture and the date of birth are not
  read, and a link to a task in a text becomes only text.
- **Undo** after an import moves its pages and tasks to the trash, and removes its projects, new lists
  and new columns.
