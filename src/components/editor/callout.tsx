"use client";

import { ReactRenderer } from "@tiptap/react";

import { Callout } from "@/lib/editor/extensions";
import { findPageIcon } from "@/lib/pages/page-icons";

export function CalloutIcon({ icon }: { icon: string }) {
  const option = findPageIcon(icon);
  return option && <option.Icon aria-hidden="true" />;
}

/** Draws the icon of a callout, which opens the picker. */
export const CalloutWithView = Callout.extend({
  addNodeView() {
    return ({ editor, node }) => {
      let current = node;
      const dom = document.createElement("div");
      dom.dataset.callout = "";
      const button = document.createElement("button");
      button.type = "button";
      button.contentEditable = "false";
      button.dataset.calloutIcon = "";
      const contentDOM = document.createElement("div");
      contentDOM.dataset.calloutContent = "";
      dom.append(button, contentDOM);

      const { icon } = node.attrs;
      const picture = new ReactRenderer(CalloutIcon, {
        editor,
        props: { icon },
        as: "span",
      });
      button.append(picture.element);

      const describe = () => {
        const { icon } = current.attrs;
        dom.dataset.icon = icon;
        button.ariaLabel = `Change icon "${findPageIcon(icon)?.name}"`;
      };
      describe();

      return {
        dom,
        contentDOM,
        update(next) {
          if (next.type !== current.type) {
            return false;
          }
          if (next.attrs.icon !== current.attrs.icon) {
            picture.updateProps({ icon: next.attrs.icon });
          }
          current = next;
          describe();
          return true;
        },
        ignoreMutation: (mutation) =>
          mutation.type !== "selection" &&
          !contentDOM.contains(mutation.target),
        destroy: () => picture.destroy(),
      };
    };
  },
});
