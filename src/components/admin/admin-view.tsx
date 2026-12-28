import type { ReactNode } from "react";

import { AdminLog } from "@/components/admin/admin-log";
import { SignUpSetting } from "@/components/admin/sign-up-setting";
import { WeekBars } from "@/components/admin/week-bars";
import { DateSync } from "@/components/shared/date-sync";
import { DayTag } from "@/components/shared/day-tag";
import { ViewLink } from "@/components/shared/view-link";
import { ViewSection } from "@/components/shared/view-section";
import { ViewTitle } from "@/components/shared/view-title";
import { buttonVariants } from "@/components/ui/button";
import { countAccounts } from "@/db/admin/accounts";
import { listAdminLog } from "@/db/admin/admin-log";
import { listLegalTexts } from "@/db/admin/legal-texts";
import { isSignUpOpen } from "@/db/admin/server-settings";
import { listWeeks } from "@/db/admin/weekly-numbers";
import { getAccountsHref } from "@/lib/admin/account-query";
import { requireAdmin } from "@/lib/auth/session";
import { formatDueDate, formatMoment } from "@/lib/dates/due-date";
import { getToday } from "@/lib/dates/request-date";
import { formatTime, toDateString } from "@/lib/dates/today";
import { formatCount } from "@/lib/format-count";
import { LEGAL_KINDS, LEGAL_TEXTS } from "@/lib/legal/legal";
import { version } from "@/lib/repository";
import { getDatabaseInfo, getRuntimeInfo } from "@/lib/server/start-info";
import { cn } from "@/lib/utils";

/** What concerns everyone on this server. Never shows what someone wrote. */
export async function AdminView(): Promise<ReactNode> {
  await requireAdmin();
  const [
    counts,
    weeks,
    legalTexts,
    log,
    signUpOpen,
    database,
    { today, timeZone, storedTimeZone, clock },
  ] = await Promise.all([
    countAccounts(),
    listWeeks(12),
    listLegalTexts(),
    listAdminLog(1, 5),
    isSignUpOpen(),
    getDatabaseInfo(),
    getToday(),
  ]);
  const runtime = getRuntimeInfo();
  const started = toDateString(runtime.startedAt, timeZone);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <ViewTitle>Admin</ViewTitle>
      <div className="divide-y *:py-8 *:first:pt-0">
        <ViewSection
          title="Accounts"
          description="Who uses Stratum here. What they write stays theirs."
        >
          <div>
            <dl className={factsClass}>
              <Fact name="Registered">
                {formatCount(counts.total, "account")},{" "}
                {counts.registered.toLocaleString("en-US")} in the last 30 days
              </Fact>
              <Fact name="In use">
                {counts.used.toLocaleString("en-US")} in the last 30 days
              </Fact>
              <Fact name="Admins">
                <ViewLink
                  href={getAccountsHref({ show: "admins" })}
                  className={linkClass}
                >
                  {formatCount(counts.admins, "admin")}
                </ViewLink>
              </Fact>
              <Fact name="Blocked">
                {counts.blocked === 0 ? (
                  "Nobody"
                ) : (
                  <ViewLink
                    href={getAccountsHref({ show: "blocked" })}
                    className={linkClass}
                  >
                    {formatCount(counts.blocked, "account")}
                  </ViewLink>
                )}
              </Fact>
            </dl>
            <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <WeekBars
                label="New accounts"
                weeks={weeks.map(({ week, registered }) => ({
                  week,
                  value: registered,
                }))}
                today={today}
              />
              <WeekBars
                label="Accounts in use"
                weeks={weeks.map(({ week, active }) => ({
                  week,
                  value: active,
                }))}
                today={today}
              />
            </div>
            <ViewLink
              href={getAccountsHref()}
              className={cn(buttonVariants({ variant: "outline" }), "mt-5")}
            >
              Manage accounts
            </ViewLink>
          </div>
        </ViewSection>
        <ViewSection
          title="Registration"
          description="Who can create an account."
        >
          <SignUpSetting open={signUpOpen} />
        </ViewSection>
        <ViewSection
          title="Legal"
          description="What everyone can read, also before they register."
        >
          <dl className={factsClass}>
            {LEGAL_KINDS.map((kind) => {
              const publishedAt = legalTexts.get(kind);
              return (
                <Fact key={kind} name={LEGAL_TEXTS[kind].title}>
                  {publishedAt
                    ? `Published ${formatMoment(publishedAt, today, timeZone, clock)}`
                    : "Not published"}
                  {" · "}
                  <ViewLink
                    href={`/admin/legal/${kind}`}
                    aria-label={`${publishedAt ? "Change" : "Write"} the ${LEGAL_TEXTS[kind].title.toLowerCase()}`}
                    className={linkClass}
                  >
                    {publishedAt ? "Change" : "Write"}
                  </ViewLink>
                </Fact>
              );
            })}
          </dl>
        </ViewSection>
        <ViewSection title="Log" description="What admins did last.">
          {log.total === 0 ? (
            <p className="text-muted-foreground">Nothing yet.</p>
          ) : (
            <div>
              <AdminLog
                entries={log.entries}
                today={today}
                timeZone={timeZone}
                clock={clock}
              />
              {log.total > log.entries.length && (
                <ViewLink
                  href="/admin/log"
                  className={cn(buttonVariants({ variant: "outline" }), "mt-4")}
                >
                  Show all
                </ViewLink>
              )}
            </div>
          )}
        </ViewSection>
        <ViewSection title="Server" description="What Stratum runs on.">
          <dl className={factsClass}>
            <Fact name="Version">Stratum {version}</Fact>
            <Fact name="Running since">
              <DayTag date={started}>
                {started === today ? "Today" : formatDueDate(started, today)}
              </DayTag>{" "}
              {formatTime(runtime.startedAt, timeZone, clock)}
            </Fact>
            <Fact name="System">
              {runtime.system}, {runtime.resources}
            </Fact>
            <Fact name="Software">
              Node.js {runtime.node}, Next.js {runtime.next}
            </Fact>
            <Fact name="Database">
              PostgreSQL {database.version}, {database.size},{" "}
              <span className="whitespace-nowrap">
                answers in {database.duration}
              </span>
            </Fact>
          </dl>
        </ViewSection>
      </div>
    </>
  );
}

const factsClass =
  "grid gap-x-6 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-y-2.5";
const linkClass = "underline underline-offset-4 hover:no-underline";

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="sm:contents">
    <dt className="text-muted-foreground max-sm:text-sm">{name}</dt>
    <dd className="wrap-anywhere">{children}</dd>
  </div>
);
