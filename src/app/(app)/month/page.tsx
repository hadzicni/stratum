import { Suspense } from "react";
import type { Metadata } from "next";

import { MonthView } from "@/components/calendar/month-view";
import { LoadingMonth } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Month · Stratum" };

export default function MonthPage({ searchParams }: PageProps<"/month">) {
  return (
    // The layout gives the month all the room there is.
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingMonth />}>
        {searchParams.then(({ month }) => (
          <MonthView month={month} />
        ))}
      </Suspense>
    </div>
  );
}
