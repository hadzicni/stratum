"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ListIcon, PlusIcon } from "lucide-react";

import { addListAction } from "@/app/actions";
import { ListNameForm } from "@/components/list-name-form";
import { SidebarLink } from "@/components/sidebar-link";
import { SidebarSection } from "@/components/sidebar-section";
import { Button } from "@/components/ui/button";
import { VIEW_CHANGE } from "@/components/view-link";
import type { List } from "@/db/schema";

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
      {adding ? (
        <div className="px-1 pt-1">
          <ListNameForm
            submitLabel="Create"
            save={async (name) => {
              const { id, error } = await addListAction(name);
              if (id) {
                setAdding(false);
                router.push(`/lists/${id}`, { transitionTypes: [VIEW_CHANGE] });
              }
              return { error };
            }}
            onClose={() => setAdding(false)}
          />
        </div>
      ) : (
        lists.length === 0 && (
          <p className="px-2 text-sm text-muted-foreground">
            Lists keep related tasks together.
          </p>
        )
      )}
    </SidebarSection>
  );
}
