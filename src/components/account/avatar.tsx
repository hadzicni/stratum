import type { ReactNode } from "react";

import { getPictureHref } from "@/lib/account/picture";
import { cn } from "@/lib/utils";

/** The picture of the user, or else what stands for it, such as a letter. */
export function Avatar({
  pictureId,
  className,
  children,
}: {
  pictureId: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full font-semibold",
        pictureId
          ? "relative bg-muted after:absolute after:inset-0 after:rounded-full after:inset-ring after:inset-ring-foreground/10"
          : "bg-foreground text-background",
        className,
      )}
    >
      {pictureId ? (
        // It has the right size already, and next/image could not sign in to get it.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={getPictureHref(pictureId)}
          alt=""
          draggable={false}
          className="size-full animate-in object-cover duration-calm fade-in"
        />
      ) : (
        children
      )}
    </span>
  );
}
