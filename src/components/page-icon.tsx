import { FileTextIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** The emoji of a page, or a sheet if it has none. */
export function PageIcon({
  icon,
  className,
}: {
  icon: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center text-[1rem] leading-none",
        className,
      )}
    >
      {icon ?? <FileTextIcon />}
    </span>
  );
}
