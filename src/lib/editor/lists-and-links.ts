import { InputRule } from "@tiptap/core";
import { Link } from "@tiptap/extension-link";
import { OrderedList } from "@tiptap/extension-list";

import { isSafeLink, parseLink } from "@/lib/editor/links";

// What the text of a page and the notes of a task have in common.

export const MAX_LIST_START = 1_000_000;

/** A numbered list, which a long number before a dot does not start. */
export const NumberedList = OrderedList.extend({
  addAttributes() {
    return {
      start: {
        default: 1,
        parseHTML: (element) => {
          const start = Number(element.getAttribute("start") ?? 1);
          return Number.isInteger(start) &&
            start >= 0 &&
            start <= MAX_LIST_START
            ? start
            : 1;
        },
      },
      type: {
        default: null,
        parseHTML: (element) =>
          /^[1aAiI]$/.exec(element.getAttribute("type") ?? "")?.[0] ?? null,
      },
    };
  },
  addInputRules() {
    return (this.parent?.() ?? []).map(
      ({ find, handler }) =>
        new InputRule({
          find,
          handler: (props) =>
            Number(props.match[1]) > MAX_LIST_START ? null : handler(props),
        }),
    );
  },
});

/** A link that only stores its address. */
export const SafeLink = Link.extend({
  addAttributes() {
    return { href: { default: null } };
  },
  parseHTML() {
    return [
      {
        tag: "a[href]",
        getAttrs: (element) =>
          isSafeLink(element.getAttribute("href")) ? null : false,
      },
    ];
  },
}).configure({
  openOnClick: false,
  defaultProtocol: "https",
  // Also sees addresses without a scheme, which then get "https".
  isAllowedUri: (url) => parseLink(url) !== null,
  HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
});
