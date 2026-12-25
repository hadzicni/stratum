/** What is written down when an admin does it, with how it reads after their name. */
export const ADMIN_ACTIONS = {
  "account-added": (who: string) => `added ${who}`,
  "password-set": (who: string) => `set a new password for ${who}`,
  "signed-out": (who: string) => `signed ${who} out everywhere`,
  blocked: (who: string) => `blocked ${who}`,
  unblocked: (who: string) => `unblocked ${who}`,
  "admin-made": (who: string) => `made ${who} an admin`,
  "admin-removed": (who: string) => `removed ${who} as an admin`,
  "account-deleted": (who: string) => `deleted the account ${who}`,
  "sign-up-opened": () => "opened the registration",
  "sign-up-closed": () => "closed the registration",
  "privacy-published": () => "published the privacy policy",
  "privacy-removed": () => "removed the privacy policy",
  "terms-published": () => "published the terms of use",
  "terms-removed": () => "removed the terms of use",
} as const;

export type AdminAction = keyof typeof ADMIN_ACTIONS;

export type LoggedAction = {
  action: AdminAction;
  /** Null if the account is gone. */
  admin: string | null;
  /** A name, or the email of a deleted account. Null if it is gone or there is none. */
  subject: string | null;
};

/** Such as "Ada Lovelace blocked Grace Hopper". */
export const describeAction = ({ action, admin, subject }: LoggedAction) =>
  `${admin ?? "A former admin"} ${ADMIN_ACTIONS[action](subject ?? "a deleted account")}`;
