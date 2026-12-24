import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingPage } from "@/components/loading-page";
import { PageView } from "@/components/page-view";
import { getPageTitle } from "@/lib/page-tree";
import { getUserPage } from "@/lib/pages";
import { requireUser } from "@/lib/session";
import { isId } from "@/lib/task-input";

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
