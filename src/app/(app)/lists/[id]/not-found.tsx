import { NotFoundMessage } from "@/components/shared/not-found-message";

export default function ListNotFound() {
  return (
    <NotFoundMessage title="List not found">
      It may have been deleted. Its tasks are kept, and you find them on the
      board or with the search.
    </NotFoundMessage>
  );
}
