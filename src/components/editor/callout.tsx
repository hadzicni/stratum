"use client";

import { ReactRenderer } from "@tiptap/react";

import { Callout, CALLOUT_ICON } from "@/lib/editor/extensions";
import { findPageIcon } from "@/lib/page-icons";

const getIcon = (icon: string) =>
  findPageIcon(icon) ?? findPageIcon(CALLOUT_ICON)!;

export function CalloutIcon({ icon }: { icon: string }) {
  const { Icon } = getIcon(icon);
  return <Icon aria-hidden="true" />;
}

/** Shows the icon of a callout, which is only an emoji in what is copied. */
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
        button.ariaLabel = `Change icon "${getIcon(icon).name}"`;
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
