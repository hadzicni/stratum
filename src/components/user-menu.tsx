import { UserNav } from "@/components/user-nav";
import { getPictureId } from "@/db/picture";
import { requireUser } from "@/lib/session";

export async function UserMenu() {
  const { id, firstName, lastName } = await requireUser();
  return (
    <UserNav
      name={`${firstName} ${lastName}`}
      pictureId={await getPictureId(id)}
    />
  );
}
