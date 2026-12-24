import { Suspense } from "react";

import { LoadingWeek } from "@/components/loading";
import { WeekView } from "@/components/week-view";

export default function WeekPage({ searchParams }: PageProps<"/">) {
  return (
    // The layout gives the week all the room there is.
    <div data-week="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingWeek />}>
        {searchParams.then(({ day }) => (
          <WeekView day={day} />
        ))}
      </Suspense>
    </div>
  );
}
