import type { ReactNode } from "react";

import { DateSync } from "@/components/date-sync";
import { DayTag } from "@/components/day-tag";
import { SignUpSetting } from "@/components/sign-up-setting";
import { ViewSection } from "@/components/view-section";
import { ViewTitle } from "@/components/view-title";
import { isSignUpOpen } from "@/db/server-settings";
import { formatDueDate } from "@/lib/due-date";
import { version } from "@/lib/repository";
import { getToday } from "@/lib/request-date";
import { requireAdmin } from "@/lib/session";
import { getDatabaseInfo, getRuntimeInfo } from "@/lib/start-info";
import { formatTime, toDateString } from "@/lib/today";

/** What concerns everyone on this server. Never shows what someone wrote. */
export async function AdminView(): Promise<ReactNode> {
  await requireAdmin();
  const [signUpOpen, database, { today, timeZone, storedTimeZone }] =
    await Promise.all([isSignUpOpen(), getDatabaseInfo(), getToday()]);
  const runtime = getRuntimeInfo();
  const startedOn = toDateString(runtime.startedAt, timeZone);

  return (
    <>
      <DateSync today={today} timeZone={storedTimeZone} />
      <ViewTitle>Admin</ViewTitle>
      <div className="divide-y *:py-8 *:first:pt-0">
        <ViewSection
          title="Registration"
          description="Who can create an account."
        >
          <SignUpSetting open={signUpOpen} />
        </ViewSection>
        <ViewSection title="Server" description="What Stratum runs on.">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-y-2.5">
            <Fact name="Version">Stratum {version}</Fact>
            <Fact name="Running since">
              <DayTag date={startedOn}>
                {startedOn === today
                  ? "Today"
                  : formatDueDate(startedOn, today)}
              </DayTag>{" "}
              {formatTime(runtime.startedAt, timeZone)}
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

const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="sm:contents">
    <dt className="text-muted-foreground max-sm:text-sm">{name}</dt>
    <dd className="wrap-anywhere">{children}</dd>
  </div>
);
