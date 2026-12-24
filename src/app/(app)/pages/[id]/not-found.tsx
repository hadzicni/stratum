import Link from "next/link";

import { ViewTitle } from "@/components/view-title";

export default function PageNotFound() {
  return (
    <>
      <ViewTitle>Page not found</ViewTitle>
      <p className="text-muted-foreground">
        It may have been deleted for good. Pages you moved to the trash are{" "}
        <Link
          href="/trash"
          className="rounded-sm text-primary underline underline-offset-4"
        >
          still there
        </Link>
        .
      </p>
    </>
  );
}
