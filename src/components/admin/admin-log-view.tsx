import { AdminLog } from "@/components/admin/admin-log";
import { DateSync } from "@/components/shared/date-sync";
import { EmptyState } from "@/components/shared/empty-state";
import { Pager } from "@/components/shared/pager";
import { ViewTitle } from "@/components/shared/view-title";
import { listAdminLog, LOG_PER_PAGE } from "@/db/admin/admin-log";
import { requireAdmin } from "@/lib/auth/session";
import { getToday } from "@/lib/dates/request-date";

/** Everything the admins did in the last year, one page at a time. */
export async function AdminLogView({ page }: { page: number }) {
  await requireAdmin();
  const [log, { today, timeZone, storedTimeZone, clock }] = await Promise.all([
    listAdminLog(page),
    getToday(),
  ]);
  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <ViewTitle
        detail={
          <p className="mt-2 text-muted-foreground">
            What admins did, for a year.
          </p>
        }
      >
        Admin log
      </ViewTitle>
      {log.total === 0 ? (
        <EmptyState drawing="nothing" title="Nothing done yet">
          What admins do with accounts and the registration is kept here.
        </EmptyState>
      ) : (
        <AdminLog
          entries={log.entries}
          today={today}
          timeZone={timeZone}
          clock={clock}
        />
      )}
      <Pager
        label="More of the log"
        page={log.page}
        perPage={LOG_PER_PAGE}
        total={log.total}
        getHref={(page) => `/admin/log?page=${page}`}
      />
    </>
  );
}
