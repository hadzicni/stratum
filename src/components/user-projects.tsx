import { ProjectNav } from "@/components/project-nav";
import { getUserProjects } from "@/lib/projects";
import { requireUser } from "@/lib/session";

export async function UserProjects() {
  const user = await requireUser();
  return <ProjectNav projects={await getUserProjects(user.id)} />;
}
