"use client";

import { useState } from "react";
import { ImageIcon, ImageOffIcon } from "lucide-react";

import { setPageCoverAction } from "@/actions/pages";
import { useOfferUndo } from "@/components/shared/undo";
import { MenuItem } from "@/components/ui/menu";
import { useServerChange } from "@/hooks/use-server-change";
import { getFileHref, getImageType, IMAGE_TYPES } from "@/lib/files/files";
import { uploadFile, UploadError } from "@/lib/files/upload-file";
import { getTiming } from "@/lib/motion/motion";
import { cn } from "@/lib/utils";

/** The cover of a page, with what changes it. */
export function usePageCover({
  id,
  coverId,
}: {
  id: string;
  coverId: string | null;
}) {
  const offerUndo = useOfferUndo();
  const [pending, startChange] = useServerChange();
  /** The image that was chosen last. It has no ID until the server has it. */
  const [chosen, setChosen] = useState<{ id?: string; src: string }>();

  function change(getNext: () => Promise<string | null>, message: string) {
    offerUndo(null);
    startChange(async () => {
      try {
        await setPageCoverAction(id, await getNext());
      } catch (error) {
        if (error instanceof UploadError) {
          offerUndo({ message: error.message });
          return;
        }
        throw error;
      }
      offerUndo({ message, undo: () => setPageCoverAction(id, coverId) });
    });
  }

  function choose() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = IMAGE_TYPES.join(",");
    input.onchange = () => {
      const [file] = input.files ?? [];
      if (!file) {
        return;
      }
      change(
        async () => {
          const start = new Uint8Array(await file.slice(0, 12).arrayBuffer());
          if (!getImageType(start)) {
            throw new UploadError(
              `"${file.name}" is not a JPEG, PNG, WebP or GIF.`,
            );
          }
          const src = URL.createObjectURL(file);
          setChosen({ src });
          const stored = await uploadFile(file.name, file);
          setChosen({ id: stored.id, src });
          return stored.id;
        },
        coverId ? "Changed the cover" : "Added the cover",
      );
    };
    input.click();
  }

  const isChosen = chosen && (pending || chosen.id === coverId);
  return {
    src: isChosen ? chosen.src : coverId && getFileHref(coverId),
    hasCover: coverId !== null,
    pending,
    choose,
    remove: () => change(async () => null, "Removed the cover"),
  };
}

type Cover = ReturnType<typeof usePageCover>;

/** What a page shows above its title. It says nothing that the text does not. */
export function PageCover({
  cover: { src, pending },
  className,
}: {
  cover: Pick<Cover, "src" | "pending">;
  className?: string;
}) {
  const [failed, setFailed] = useState<string>();
  if (!src || failed === src) {
    return null;
  }
  return (
    <div
      aria-busy={pending}
      className={cn(
        "h-36 overflow-hidden rounded-xl bg-muted sm:h-52",
        // One that the user just chose makes room for itself.
        "transition-[height,margin] duration-calm ease-settle aria-busy:starting:mb-0 aria-busy:starting:h-0",
        className,
      )}
    >
      {/* It is private, so next/image could not get it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        decoding="async"
        draggable={false}
        className="size-full object-cover"
        onLoad={(event) => {
          const timing = getTiming("travel");
          if (timing) {
            event.currentTarget.animate({ opacity: [0, 1] }, timing);
          }
        }}
        onError={() => setFailed(src)}
      />
    </div>
  );
}

/** What the menu of an open page has for its cover. */
export const PageCoverItems = ({
  cover: { hasCover, choose, remove },
}: {
  cover: Pick<Cover, "hasCover" | "choose" | "remove">;
}) => (
  <>
    <MenuItem onClick={choose}>
      <ImageIcon />
      {hasCover ? "Change cover" : "Add cover"}
    </MenuItem>
    {hasCover && (
      <MenuItem onClick={remove}>
        <ImageOffIcon />
        Remove cover
      </MenuItem>
    )}
  </>
);
