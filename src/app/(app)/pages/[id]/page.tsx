import { Suspense } from "react";
import type { Metadata } from "next";

import { PageView } from "@/components/pages/page-view";
import { LoadingPage } from "@/components/shared/loading";
import { requireUser } from "@/lib/auth/session";
import { getPageTitle } from "@/lib/pages/page-tree";
import { getUserPage } from "@/lib/pages/pages";
import { isId } from "@/lib/tasks/task-input";

export async function generateMetadata({
  params,
}: PageProps<"/pages/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const page = isId(id) ? await getUserPage(user.id, id) : undefined;
  return { title: `${page ? getPageTitle(page) : "Page not found"} · Stratum` };
}

export default function PagePage({ params }: PageProps<"/pages/[id]">) {
  return (
    <Suspense fallback={<LoadingPage />}>
      {params.then(({ id }) => (
        <PageView key={id} id={id} />
      ))}
    </Suspense>
  );
}
