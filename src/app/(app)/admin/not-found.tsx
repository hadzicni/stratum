import { NotFoundMessage } from "@/components/shared/not-found-message";

export default function AdminNotFound() {
  return (
    <NotFoundMessage title="Nothing here">
      There is no such view, or it is not for your account.
    </NotFoundMessage>
  );
}
