import { UserNav } from "@/components/user-nav";
import { requireUser } from "@/lib/session";

export async function UserMenu() {
  const { name } = await requireUser();
  return <UserNav name={name} />;
}
