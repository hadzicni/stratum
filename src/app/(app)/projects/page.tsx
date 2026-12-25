import { Suspense } from "react";
import type { Metadata } from "next";

import { NewProjectButton } from "@/components/projects/new-project";
import { ProjectsView } from "@/components/projects/projects-view";
import { LoadingTasks } from "@/components/shared/loading";
import { ViewTitle } from "@/components/shared/view-title";

export const metadata: Metadata = { title: "Projects · Stratum" };

export default function ProjectsPage() {
  return (
    <>
      <ViewTitle action={<NewProjectButton />}>Projects</ViewTitle>
      <Suspense fallback={<LoadingTasks />}>
        <ProjectsView />
      </Suspense>
    </>
  );
}
