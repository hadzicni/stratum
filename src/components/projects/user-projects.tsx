import { ProjectNav } from "@/components/projects/project-nav";
import { requireUser } from "@/lib/auth/session";
import { getUserProjects } from "@/lib/projects/projects";

export async function UserProjects() {
  const user = await requireUser();
  return <ProjectNav projects={await getUserProjects(user.id)} />;
}
