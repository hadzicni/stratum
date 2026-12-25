import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingBoard } from "@/components/loading";
import { ProjectView } from "@/components/project-view";
import { getUserProjects } from "@/lib/projects";
import { requireUser } from "@/lib/session";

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
