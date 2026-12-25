"use client";

import { useRouter } from "next/navigation";

import { createPageAction } from "@/app/page-actions";
import { VIEW_CHANGE } from "@/components/shared/view-link";
import { useServerChange } from "@/hooks/use-server-change";

let createdId: string | undefined;

/** Lets writing start as soon as a new page with a title opens. */
export function setCreatedPage(id: string) {
  createdId = id;
}

/** Whether the page was just created with a title, so that writing can start. */
export function takeCreatedPage(id: string): boolean {
  const created = createdId === id;
  createdId = undefined;
  return created;
}

/** Returns a function that creates a page and opens it. */
export function useCreatePage() {
  const router = useRouter();
  const [creating, startCreate] = useServerChange();

  const createPage = (parentId: string | null, title?: string) =>
    startCreate(async () => {
      const { id } = await createPageAction(parentId, title);
      if (id) {
        createdId = title ? id : undefined;
        router.push(`/pages/${id}`, { transitionTypes: [VIEW_CHANGE] });
      }
    });

  return { createPage, creating };
}
