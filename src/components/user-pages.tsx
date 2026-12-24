import { PageNav } from "@/components/page-nav";
import { getUserPages } from "@/lib/pages";
import { requireUser } from "@/lib/session";

export async function UserPages() {
  const user = await requireUser();
  return <PageNav pages={await getUserPages(user.id)} />;
}
