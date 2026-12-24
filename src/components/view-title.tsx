import type { ReactNode } from "react";

export function ViewTitle({
  children,
  detail,
}: {
  children: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="mb-6 md:mb-8">
      <h1 className="text-title font-bold wrap-anywhere">{children}</h1>
      {detail}
    </div>
  );
}
