import type { ReactNode } from "react";

export function ViewTitle({
  children,
  detail,
  action,
}: {
  children: ReactNode;
  detail?: ReactNode;
  /** Shown next to the title. */
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 md:mb-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 text-title font-bold wrap-anywhere">
          {children}
        </h1>
        {action}
      </div>
      {detail}
    </div>
  );
}
