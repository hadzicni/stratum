"use client";

import { useEffect, useEffectEvent } from "react";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type ReactNodeViewProps,
} from "@tiptap/react";

import { LinkCard, toShortAddress } from "@/lib/editor/blocks/link-card";
import type { LinkPreview } from "@/lib/link-preview";

/** A link in a page with what its site says about itself. */
export function LinkCardContent({
  href,
  title,
  description,
}: {
  href?: string;
  title?: string | null;
  description?: string;
}) {
  const address = toShortAddress(href!);
  return (
    <a
      className="link-card"
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      draggable={false}
    >
      <strong>{title || address}</strong>
      {description && <span>{description}</span>}
      {title && <small>{address}</small>}
    </a>
  );
}

function LinkCardView({ node, editor, getPos }: ReactNodeViewProps) {
  const { href, title } = node.attrs;
  const save = useEffectEvent((preview: LinkPreview) => {
    const pos = getPos();
    if (pos !== undefined && !editor.isDestroyed) {
      editor.view.dispatch(
        editor.state.tr
          .setNodeMarkup(pos, undefined, { href, ...preview })
          // Nothing that the user did, so there is nothing to undo.
          .setMeta("addToHistory", false),
      );
    }
  });

  const isNew = title === null;
  useEffect(() => {
    if (!isNew) {
      return;
    }
    const controller = new AbortController();
    async function load() {
      const response = await fetch("/api/link-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ href }),
        signal: controller.signal,
      });
      if (response.ok) {
        save(await response.json());
      }
    }
    // It shows its address until then, and asks again when the page is opened.
    load().catch(() => {});
    return () => controller.abort();
  }, [href, isNew]);

  return (
    <NodeViewWrapper>
      <LinkCardContent {...node.attrs} />
    </NodeViewWrapper>
  );
}

/** The card for the editor, where Enter opens the selected one. */
export const LinkCardWithView = LinkCard.extend({
  addNodeView() {
    return ReactNodeViewRenderer(LinkCardView);
  },
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const block =
          editor.isActive(this.name) &&
          editor.view.nodeDOM(editor.state.selection.from);
        if (!(block instanceof HTMLElement)) {
          return false;
        }
        block.querySelector("a")?.click();
        return true;
      },
    };
  },
});
