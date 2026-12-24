"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ListIcon, PlusIcon } from "lucide-react";

import { addListAction } from "@/app/actions";
import { NameDialog } from "@/components/name-dialog";
import { SidebarLink } from "@/components/sidebar-link";
import { SidebarSection } from "@/components/sidebar-section";
import { Button } from "@/components/ui/button";
import { VIEW_CHANGE } from "@/components/view-link";
import type { List } from "@/db/schema";
import { MAX_LIST_NAME_LENGTH } from "@/lib/task-input";

export function ListNav({ lists }: { lists: List[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);

  return (
    <SidebarSection
      title="Lists"
      action={
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="New list"
          title="New list"
          aria-haspopup="dialog"
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
        </Button>
      }
    >
      {lists.map(({ id, name }) => (
        <SidebarLink
          key={id}
          href={`/lists/${id}`}
          current={pathname === `/lists/${id}`}
          icon={<ListIcon />}
        >
          {name}
        </SidebarLink>
      ))}
      {lists.length === 0 && (
        <p className="px-2 text-sm text-muted-foreground">
          Lists keep related tasks together.
        </p>
      )}
      <NameDialog
        open={adding}
        onOpenChange={setAdding}
        title="New list"
        placeholder="Such as Home or Groceries"
        maxLength={MAX_LIST_NAME_LENGTH}
        save={async (name) => {
          const { id, error } = await addListAction(name);
          if (id) {
            router.push(`/lists/${id}`, { transitionTypes: [VIEW_CHANGE] });
          }
          return { error };
        }}
      />
    </SidebarSection>
  );
}
