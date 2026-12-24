import { FileTextIcon, FolderIcon, FolderOpenIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The emoji of a page or folder, or a sheet or folder if it has none. */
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
  const Icon = !isFolder ? FileTextIcon : open ? FolderOpenIcon : FolderIcon;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center text-[1rem] leading-none",
        className,
      )}
    >
      {icon ?? <Icon />}
    </span>
  );
}
