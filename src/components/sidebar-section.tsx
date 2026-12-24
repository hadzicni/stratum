import { useId, type ReactNode } from "react";

export function SidebarSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <nav aria-labelledby={id}>
      <div className="mb-0.5 flex h-7 items-center justify-between pr-1 pl-2">
        <h2 id={id} className="text-sm font-medium text-muted-foreground">
          {title}
        </h2>
        {action}
      </div>
      <div className="space-y-px">{children}</div>
    </nav>
  );
}
