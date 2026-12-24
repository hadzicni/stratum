"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { FilterButton } from "@/components/board-filter";
import type { List } from "@/db/schema";
import { parseFilter } from "@/lib/board-filter";
import { getCompletedHref } from "@/lib/completed";

export function FilterCompleted({ lists }: { lists: List[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [, startChange] = useTransition();
  const [filter, setFilter] = useOptimistic({
    ...parseFilter(params, lists),
    due: [],
  });

  return (
    <FilterButton
      filter={filter}
      lists={lists}
      dues={[]}
      onChange={({ lists }) =>
        startChange(() => {
          setFilter({ due: [], lists });
          router.replace(getCompletedHref(lists), { scroll: false });
        })
      }
    />
  );
}
