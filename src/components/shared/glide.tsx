"use client";

import {
  Component,
  useRef,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";

import { glideFrom, takeSpots, type Spots } from "@/lib/motion/glide";

/**
 * Moves everything with a `data-glide` name inside `within` from its old place to
 * its new one whenever this renders again. Lists that scroll need
 * `data-glide-clip`, so that something can fly from one to another.
 *
 * A class, because only that can look at the page right before it changes.
 */
export class Glide extends Component<{
  within: RefObject<HTMLElement | null>;
  /** Moves only a part of what has a name. */
  selector?: string;
  /** Moves things only when this changes. */
  on?: unknown;
  children?: ReactNode;
}> {
  getSnapshotBeforeUpdate({ on }: { on?: unknown }): Spots | null {
    const { within, selector } = this.props;
    if (on !== undefined && on === this.props.on) {
      return null;
    }
    // Nothing was seen while Next.js hid the view.
    return within.current?.checkVisibility()
      ? takeSpots(within.current, selector)
      : null;
  }

  componentDidUpdate(_props: unknown, _state: unknown, before: Spots | null) {
    const { within, selector } = this.props;
    if (before && within.current) {
      glideFrom(before, within.current, selector);
    }
  }

  render() {
    return this.props.children;
  }
}

/** The same for what the server renders. */
export function GlideArea(props: ComponentProps<"div">) {
  const area = useRef<HTMLDivElement>(null);
  return (
    <Glide within={area}>
      <div ref={area} {...props} />
    </Glide>
  );
}
