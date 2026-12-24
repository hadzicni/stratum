import Link from "next/link";

import { NotFoundMessage } from "@/components/not-found-message";

export default function PageNotFound() {
  return (
    <NotFoundMessage title="Page not found">
      It may have been deleted for good. Pages you moved to the trash are{" "}
      <Link
        href="/trash"
        className="rounded-sm text-primary underline underline-offset-4"
      >
        still there
      </Link>
      .
    </NotFoundMessage>
  );
}
