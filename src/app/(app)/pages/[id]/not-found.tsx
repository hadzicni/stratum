import { NotFoundMessage } from "@/components/shared/not-found-message";
import { ViewLink } from "@/components/shared/view-link";

export default function PageNotFound() {
  return (
    <NotFoundMessage title="Page not found">
      It may have been deleted for good. Pages you moved to the trash are{" "}
      <ViewLink
        href="/trash"
        className="rounded-sm text-primary underline underline-offset-4"
      >
        still there
      </ViewLink>
      .
    </NotFoundMessage>
  );
}
