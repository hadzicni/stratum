import { UserNav } from "@/components/layout/user-nav";
import { getPictureId } from "@/db/account/picture";
import { requireUser } from "@/lib/auth/session";

export async function UserMenu() {
  const { id, firstName, lastName, isAdmin } = await requireUser();
  return (
    <UserNav
      name={`${firstName} ${lastName}`}
      pictureId={await getPictureId(id)}
      isAdmin={isAdmin}
    />
  );
}
