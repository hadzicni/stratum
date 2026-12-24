import { NotFoundMessage } from "@/components/not-found-message";

export default function ListNotFound() {
  return (
    <NotFoundMessage title="List not found">
      It may have been deleted. Its tasks are kept, and you find them in the
      week or with the search.
    </NotFoundMessage>
  );
}
