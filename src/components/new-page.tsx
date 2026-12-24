"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { createPageAction } from "@/app/page-actions";

let createdId: string | undefined;

/** Whether the page was just created with a title, so that writing can start. */
export function takeCreatedPage(id: string): boolean {
  const created = createdId === id;
  createdId = undefined;
  return created;
}

/** Returns a function that creates a page and opens it. */
export function useCreatePage() {
  const router = useRouter();
  const [creating, startCreate] = useTransition();

  const createPage = (parentId: string | null, title?: string) =>
    startCreate(async () => {
      const { id } = await createPageAction(parentId, title);
      if (id) {
        createdId = title ? id : undefined;
        router.push(`/pages/${id}`);
      }
    });

  return { createPage, creating };
}
