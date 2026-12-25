import { Suspense } from "react";
import type { Metadata } from "next";

import { BoardView } from "@/components/board/board-view";
import { LoadingBoard } from "@/components/shared/loading";

export const metadata: Metadata = { title: "Board · Stratum" };

export default function BoardPage() {
  return (
    // The layout gives the board all the room there is.
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingBoard />}>
        <BoardView />
      </Suspense>
    </div>
  );
}
