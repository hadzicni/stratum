import { SESSION_DAYS } from "@/lib/auth/session-days";
import type { LegalKind } from "@/lib/legal/legal";
import { KEEP_DAYS } from "@/lib/pages/page-versions";
import { TRASH_DAYS } from "@/lib/pages/trash-days";

/**
 * Something to start from, in Markdown. It has what Stratum does itself, so change it
 * together with what is stored. Only who runs the server knows the rest.
 */
export const LEGAL_DRAFTS: Record<LegalKind, string> = {
  privacy: `## Who is responsible

TODO: name, address and email of who runs this server.

## What is stored

- **Your account:** your name, your email, your password in a form that cannot be read back, and, if you add them, your date of birth and a picture.
- **What you write:** your pages and tasks with the images and files in them, lists, projects and settings. Files are stored as you add them, with everything that is in them, such as where a photo was taken.
- **What you opened last:** so that you find it again on all of your devices.
- **Your devices:** for each device you are signed in on, its IP address, its browser and when it was last used.

## What it is used for

Only to run Stratum for you: to sign you in, to show what you wrote, and to keep accounts safe. There is no advertising, no tracking and no analysis by others. The legal basis is TODO: for example the contract with you and the interest in a safe service.

## Cookies

Stratum only sets cookies that it needs: one that keeps you signed in, one with your time zone, and those with the settings of your device. Your browser also keeps the theme and a few other settings.

## Who can see it

The admins of this server see your name, your email, when you registered and were last here, and how many pages and tasks you have. Stratum does not show them what you wrote. Whoever runs the server can technically reach everything that is stored on it.

The server is hosted by TODO: name and country of the hosting provider. Nothing is passed on to anyone else.

If you show a link as a card, the server asks that site for the title and the description of the page. The site sees the address of the server, but nothing about you.

## How long it is kept

- What you write stays until you delete it for good, or for ${TRASH_DAYS} days in the trash if you choose that, and everything in your account until you delete the account.
- How the text of a page was before is kept for up to ${KEEP_DAYS} days, to bring it back.
- An image or file is deleted about a week after no page, task or earlier version has it anymore.
- You are signed out on a device that you have not used for ${SESSION_DAYS} days. What is stored about a device is deleted when you sign out on it, or within an hour after you were signed out.
- What admins did with accounts is kept for a year. If an admin deletes an account, that includes its email.
- How many people use Stratum in each week is kept as a number. To count you once, your account has the last week in which you were here.
- Backups and the logs of the server are kept for TODO: how long.

## Your rights

You can see and change your data in Stratum, export everything as files, and delete your account with everything in it in your profile. You can also ask for information, correction or deletion at the address above, and complain to TODO: the data protection authority in charge.
`,
  terms: `## What this is about

These terms apply to everyone who uses Stratum on this server, which is run by TODO: name and address.

## Your account

- Give a correct email, and keep your password to yourself.
- You are responsible for what happens with your account.
- TODO: from which age one may use it.

## What you write

It stays yours. You allow the server to store it and to show it to you, and nothing more. Do not store anything that is against the law or violates the rights of others.

## What is not allowed

Do not try to get into the accounts of others, to disturb the server or to use it for spam. An account that does may be blocked or deleted.

## Availability

Stratum is offered as it is. It may be unavailable at times, and data can be lost, so export what matters to you. Liability is limited to what the law requires. TODO: check this for your country.

## The end

You can delete your account at any time. TODO: how and when the service or an account can be ended from your side.

## Changes and law

TODO: how changes to these terms are announced, and which law applies.
`,
};
