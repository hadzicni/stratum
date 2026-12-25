import { Suspense } from "react";
import type { Metadata } from "next";

import { WeekView } from "@/components/calendar/week-view";
import { LoadingWeek } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Week · Stratum" };

export default function WeekPage({ searchParams }: PageProps<"/week">) {
  return (
    // The layout gives the week all the room there is.
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingWeek />}>
        {searchParams.then(({ day }) => (
          <WeekView day={day} />
        ))}
      </Suspense>
    </div>
  );
}
