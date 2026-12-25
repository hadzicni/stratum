import { cache } from "react";

import { listProjects } from "@/db/projects/projects";

// The sidebar, the view and its title all ask for the same data.
export const getUserProjects = cache(listProjects);
