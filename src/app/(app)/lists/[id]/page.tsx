import { Suspense } from "react";
import type { Metadata } from "next";

import { BoardView } from "@/components/board/board-view";
import { LoadingBoard } from "@/components/shared/loading";

export const metadata: Metadata = { title: "List · Stratum" };

export default function ListPage({ params }: PageProps<"/lists/[id]">) {
  return (
    <div data-wide="" className="lg:flex lg:h-full lg:flex-col">
      <Suspense fallback={<LoadingBoard />}>
        {params.then(({ id }) => (
          <BoardView key={id} listId={id} />
        ))}
      </Suspense>
    </div>
  );
}
