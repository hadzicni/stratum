import { PageNav } from "@/components/pages/page-nav";
import { requireUser } from "@/lib/auth/session";
import { getUserPages } from "@/lib/pages/pages";

export async function UserPages() {
  const user = await requireUser();
  return <PageNav pages={await getUserPages(user.id)} />;
}
