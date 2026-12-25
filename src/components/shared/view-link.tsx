import type { ComponentProps } from "react";
import Link from "next/link";

/** Marks a navigation as one to another view, which is shown with a transition. */
export const VIEW_CHANGE = "view-change";

/** A link to another view of the app. Links within a view use `next/link`. */
export function ViewLink(props: ComponentProps<typeof Link>) {
  return <Link transitionTypes={[VIEW_CHANGE]} {...props} />;
}
