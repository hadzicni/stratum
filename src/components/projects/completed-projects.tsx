"use client";

import { useState, type ReactNode } from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronRightIcon } from "lucide-react";

import { useFoldedGroup } from "@/hooks/use-folded-group";

/** The projects that are over, which fold since there are more and more of them. */
export function CompletedProjects({
  count,
  children,
}: {
  count: number;
  children: ReactNode;
}) {
  const { folded, setFolded, sentGroup } = useFoldedGroup("Completed projects");
  // It moves when the user asks for it, not when it is loaded.
  const [unfolds, setUnfolds] = useState(false);

  return (
    <Collapsible.Root
      open={!folded}
      onOpenChange={(open) => {
        setUnfolds(true);
        setFolded(!open);
      }}
      data-group={sentGroup}
      render={<section />}
    >
      <h2 className="text-lg font-semibold tracking-tight">
        <Collapsible.Trigger className="group/label -ml-1.5 flex items-center gap-1.5 rounded-md px-1.5 py-1 transition-colors hover:bg-muted">
          <ChevronRightIcon
            aria-hidden="true"
            className="fold-arrow size-4 text-muted-foreground transition-[rotate] duration-calm group-data-panel-open/label:rotate-90"
          />
          Completed
          <span className="font-normal text-muted-foreground">{count}</span>
        </Collapsible.Trigger>
      </h2>
      <div data-unfolds={unfolds ? "" : undefined}>
        <Collapsible.Panel className="unfold overflows">
          <div className="pt-1.5">{children}</div>
        </Collapsible.Panel>
      </div>
    </Collapsible.Root>
  );
}
