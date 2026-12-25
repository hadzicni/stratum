import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Something in a list of the profile, with what can be done with it at its end. */
export function ProfileRow({
  icon: Icon,
  title,
  detail,
  children,
  ...props
}: Omit<ComponentProps<"li">, "title" | "className"> & {
  icon: LucideIcon;
  title: string;
  detail: ReactNode;
}) {
  return (
    <li className="flex min-h-14 items-center gap-3.5 py-2" {...props}>
      <Icon
        aria-hidden="true"
        strokeWidth={1.5}
        className="size-6 shrink-0 text-muted-foreground"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{title}</p>
        <div className="text-sm wrap-anywhere text-muted-foreground">
          {detail}
        </div>
      </div>
      {children}
    </li>
  );
}
