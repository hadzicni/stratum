import { AdminLog } from "@/components/admin-log";
import { DateSync } from "@/components/date-sync";
import { EmptyState } from "@/components/empty-state";
import { Pager } from "@/components/pager";
import { ViewTitle } from "@/components/view-title";
import { listAdminLog, LOG_PER_PAGE } from "@/db/admin-log";
import { getToday } from "@/lib/request-date";
import { requireAdmin } from "@/lib/session";

/** Everything the admins did in the last year, one page at a time. */
export async function AdminLogView({ page }: { page: number }) {
  await requireAdmin();
  const [log, { today, timeZone, storedTimeZone }] = await Promise.all([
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
        <AdminLog entries={log.entries} today={today} timeZone={timeZone} />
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
