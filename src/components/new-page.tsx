"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { createPageAction } from "@/app/page-actions";

/** Returns a function that creates a page and opens it. */
export function useCreatePage() {
  const router = useRouter();
  const [creating, startCreate] = useTransition();

  const createPage = (parentId: string | null) =>
    startCreate(async () => {
      const { id } = await createPageAction(parentId);
      if (id) {
        router.push(`/pages/${id}`);
      }
    });

  return { createPage, creating };
}
