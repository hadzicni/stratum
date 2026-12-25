import { SEARCH_MAX_LENGTH } from "@/lib/search";

export const ACCOUNTS_PER_PAGE = 50;

/** Which accounts are listed. The first one is the default. */
export const ACCOUNT_FILTERS = {
  all: "All accounts",
  admins: "Admins",
  blocked: "Blocked",
  "signed-out": "Not signed in",
} as const;

/** What comes first. The first one is the default. */
export const ACCOUNT_ORDERS = {
  newest: "Newest first",
  used: "Last used first",
  name: "By name",
} as const;

export type AccountFilter = keyof typeof ACCOUNT_FILTERS;
export type AccountOrder = keyof typeof ACCOUNT_ORDERS;

/** What the list of accounts shows. */
export type AccountQuery = {
  text: string;
  show: AccountFilter;
  order: AccountOrder;
  /** Starts at 1. */
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

/** Reads from the address what to list. */
export function parseAccountQuery({
  q,
  show,
  order,
  page,
}: Params): AccountQuery {
  const number = Number(page);
  return {
    text: typeof q === "string" ? q.slice(0, SEARCH_MAX_LENGTH) : "",
    show: isKey(ACCOUNT_FILTERS, show) ? show : "all",
    order: isKey(ACCOUNT_ORDERS, order) ? order : "newest",
    // PostgreSQL has no place for more, and nobody has that many accounts.
    page: Number.isInteger(number) && number > 0 ? Math.min(number, 1e6) : 1,
  };
}

const isKey = <T extends object>(
  object: T,
  key: string | string[] | undefined,
): key is Extract<keyof T, string> =>
  typeof key === "string" && Object.hasOwn(object, key);

/** The address of a list of accounts. */
export function getAccountsHref({
  text = "",
  show = "all",
  order = "newest",
  page = 1,
}: Partial<AccountQuery> = {}): string {
  const params = new URLSearchParams({
    ...(text && { q: text }),
    ...(show !== "all" && { show }),
    ...(order !== "newest" && { order }),
    ...(page > 1 && { page: String(page) }),
  });
  return params.size > 0 ? `/admin/accounts?${params}` : "/admin/accounts";
}
