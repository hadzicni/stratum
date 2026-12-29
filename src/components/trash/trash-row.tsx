import type { ReactNode } from "react";

import { DayTag } from "@/components/shared/day-tag";
import { Button } from "@/components/ui/button";

/** Something in the trash, which can be restored or deleted for good. */
export function TrashRow({
  id,
  icon,
  title,
  name,
  deletedOn,
  deletedDay,
  detail,
  onRestore,
  onDelete,
  disabled,
  children,
}: {
  id: string;
  icon: ReactNode;
  /** The name, maybe as a link. */
  title: ReactNode;
  name: string;
  deletedOn: string;
  /** The name of the day it was deleted on. */
  deletedDay: string;
  detail?: ReactNode;
  onRestore: () => void;
  onDelete: () => void;
  disabled: boolean;
  /** The dialog that asks before it is deleted. */
  children?: ReactNode;
}) {
  return (
    <li
      data-glide={`trashed-${id}`}
      className="flex items-center gap-x-2 gap-y-2.5 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted max-sm:flex-col max-sm:items-stretch"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
        {icon}
        <div className="min-w-0">
          {title}
          <p className="mt-0.5 text-sm text-muted-foreground">
            Deleted <DayTag date={deletedOn}>{deletedDay}</DayTag>
            {detail}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 gap-1 max-sm:flex-row-reverse max-sm:justify-end max-sm:pl-5.5">
        <Button
          variant="ghost"
          size="sm"
          className="hover:bg-accent"
          aria-label={`Delete for good: "${name}"`}
          onClick={onDelete}
          disabled={disabled}
        >
          Delete for good
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-foreground hover:bg-accent"
          aria-label={`Restore "${name}"`}
          onClick={onRestore}
          disabled={disabled}
        >
          Restore
        </Button>
      </div>
      {children}
    </li>
  );
}
