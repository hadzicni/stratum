import { FileTextIcon, FolderIcon, FolderOpenIcon } from "lucide-react";

import { findPageIcon } from "@/lib/pages/page-icons";
import { cn } from "@/lib/utils";

/** The icon that was chosen for a page or folder, or a sheet or folder. */
export function PageIcon({
  icon,
  isFolder,
  open,
  className,
}: {
  icon: string | null;
  isFolder?: boolean;
  /** Whether the folder shows what is inside it. */
  open?: boolean;
  className?: string;
}) {
  const Icon =
    findPageIcon(icon)?.Icon ??
    (!isFolder ? FileTextIcon : open ? FolderOpenIcon : FolderIcon);
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-5 shrink-0 place-items-center", className)}
    >
      <Icon />
    </span>
  );
}
