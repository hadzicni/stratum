import { Suspense } from "react";
import type { Metadata } from "next";

import { LoadingTasks } from "@/components/loading";
import { NewProjectButton } from "@/components/new-project";
import { ProjectsView } from "@/components/projects-view";
import { ViewTitle } from "@/components/view-title";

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
