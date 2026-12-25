import { TargetIcon } from "lucide-react";

import { findPageIcon } from "@/lib/pages/page-icons";

/** The icon that was chosen for a project, or the one of all projects. */
export function ProjectIcon({ icon }: { icon?: string | null }) {
  const Icon = findPageIcon(icon)?.Icon ?? TargetIcon;
  return <Icon />;
}
