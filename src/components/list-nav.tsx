"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";

import { addListAction } from "@/app/actions";
import { ListNameForm } from "@/components/list-name-form";
import { Button } from "@/components/ui/button";
import type { List } from "@/db/schema";

export function ListNav({ lists }: { lists: List[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);

  return (
    <nav
      aria-label="Lists"
      className="-mx-2.5 flex flex-wrap items-center gap-1"
    >
      {lists.map(({ id, name }) => (
        <Link
          key={id}
          href={`/lists/${id}`}
          aria-current={pathname === `/lists/${id}` ? "page" : undefined}
          className="max-w-full truncate rounded-lg px-2.5 py-1 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
        >
          {name}
        </Link>
      ))}
      {adding ? (
        <ListNameForm
          submitLabel="Create"
          save={async (name) => {
            const { id, error } = await addListAction(name);
            if (id) {
              setAdding(false);
              router.push(`/lists/${id}`);
            }
            return { error };
          }}
          onClose={() => setAdding(false)}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          onClick={() => setAdding(true)}
        >
          <PlusIcon />
          New list
        </Button>
      )}
    </nav>
  );
}
