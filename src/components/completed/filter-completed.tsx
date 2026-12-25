"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { FilterButton } from "@/components/board/board-filter";
import type { List } from "@/db/schema";
import { NO_FILTER, parseFilter } from "@/lib/tasks/board-filter";
import { getCompletedHref } from "@/lib/tasks/completed";

export function FilterCompleted({ lists }: { lists: List[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const [, startChange] = useTransition();
  const [filter, setFilter] = useOptimistic({
    ...NO_FILTER,
    lists: parseFilter(params, { lists }).lists,
  });

  return (
    <FilterButton
      filter={filter}
      lists={lists}
      onlyLists
      onChange={({ lists }) =>
        startChange(() => {
          setFilter({ ...NO_FILTER, lists });
          router.replace(getCompletedHref(lists), { scroll: false });
        })
      }
    />
  );
}
