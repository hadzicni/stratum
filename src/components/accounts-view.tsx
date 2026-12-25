import { Accounts } from "@/components/accounts";
import { DateSync } from "@/components/date-sync";
import { ViewTitle } from "@/components/view-title";
import { listAccounts } from "@/db/accounts";
import type { AccountQuery } from "@/lib/account-query";
import { formatShortDate } from "@/lib/due-date";
import { formatCount } from "@/lib/format-count";
import { getToday } from "@/lib/request-date";
import { requireAdmin } from "@/lib/session";
import { toDateString } from "@/lib/today";

/** Everyone who has an account here, one page at a time. */
export async function AccountsView({ query }: { query: AccountQuery }) {
  const { id: adminId } = await requireAdmin();
  const [{ accounts, total, page }, { today, timeZone, storedTimeZone }] =
    await Promise.all([listAccounts(query), getToday()]);
  const toDay = (instant: Date) => {
    const date = toDateString(instant, timeZone);
    return {
      date,
      name: date === today ? "Today" : formatShortDate(date, today),
    };
  };

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <ViewTitle>Accounts</ViewTitle>
      <Accounts
        query={{ ...query, page }}
        total={total}
        accounts={accounts.map((account) => ({
          id: account.id,
          name: `${account.firstName} ${account.lastName}`,
          email: account.email,
          current: account.id === adminId,
          admin: account.isAdmin,
          blocked: account.blockedAt !== null,
          registered: toDay(account.registeredAt),
          used: account.usedAt && toDay(account.usedAt),
          contents: `${formatCount(account.pages, "page")}, ${formatCount(account.tasks, "task")}`,
        }))}
      />
    </>
  );
}
