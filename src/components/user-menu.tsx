import { UserNav } from "@/components/user-nav";
import { getPictureId } from "@/db/picture";
import { requireUser } from "@/lib/session";

export async function UserMenu() {
  const { id, name } = await requireUser();
  return <UserNav name={name} pictureId={await getPictureId(id)} />;
}
