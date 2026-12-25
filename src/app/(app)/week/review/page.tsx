import { Suspense } from "react";
import type { Metadata } from "next";

import { ReviewView } from "@/components/calendar/review-view";
import { LoadingTasks } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Review · Stratum" };

export default function ReviewPage({
  searchParams,
}: PageProps<"/week/review">) {
  return (
    <Suspense fallback={<LoadingTasks />}>
      {searchParams.then(({ day }) => (
        <ReviewView day={day} />
      ))}
    </Suspense>
  );
}
