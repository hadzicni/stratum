import { ListIcon as DefaultIcon } from "lucide-react";

import { findPageIcon } from "@/lib/pages/page-icons";

/** The icon that was chosen for a list, or the one of all lists. */
export function ListIcon({ icon }: { icon?: string | null }) {
  const Icon = findPageIcon(icon)?.Icon ?? DefaultIcon;
  return <Icon />;
}
