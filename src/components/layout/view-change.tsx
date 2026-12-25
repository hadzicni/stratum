"use client";

import { Component } from "react";
import { usePathname } from "next/navigation";

/** Remembers how far the old view was scrolled, for its picture on the way out. */
class ScrollKeeper extends Component<{ pathname: string }> {
  getSnapshotBeforeUpdate() {
    return window.scrollY;
  }

  componentDidUpdate(_props: unknown, _state: unknown, scrolled: number) {
    document.documentElement.style.setProperty("--scrolled", `${scrolled}`);
  }

  render() {
    return null;
  }
}

/** Reads the path apart from the shell, which is prerendered without one. */
export function ViewChange() {
  return <ScrollKeeper pathname={usePathname()} />;
}
