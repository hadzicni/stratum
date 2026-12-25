import { Suspense } from "react";
import type { Metadata } from "next";

import { ProjectView } from "@/components/projects/project-view";
import { LoadingBoard } from "@/components/shared/loading";
import { requireUser } from "@/lib/auth/session";
import { getUserProjects } from "@/lib/projects/projects";

export async function generateMetadata({
  params,
}: PageProps<"/projects/[id]">): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser();
  const projects = await getUserProjects(user.id);
  const name = projects.find((project) => project.id === id)?.name;
  return { title: `${name ?? "Project not found"} · Stratum` };
}

export default function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  return (
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingBoard />}>
        {params.then(({ id }) => (
          <ProjectView key={id} id={id} />
        ))}
      </Suspense>
    </div>
  );
}
