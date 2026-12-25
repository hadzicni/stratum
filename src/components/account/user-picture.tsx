"use client";

import { useRef, useState } from "react";
import { CameraIcon, ImageUpIcon, Trash2Icon } from "lucide-react";

import { savePictureAction } from "@/app/account-actions";
import { Avatar } from "@/components/account/avatar";
import { PictureCrop } from "@/components/account/picture-crop";
import { useOfferUndo } from "@/components/shared/undo";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Menu, MenuContent, MenuItem } from "@/components/ui/menu";
import { useServerChange } from "@/hooks/use-server-change";
import { getPictureHref } from "@/lib/account/picture";
import { chooseImage, readImage } from "@/lib/files/read-image";

/** The picture of the user, or the first letter of the name. A click changes it. */
export function UserPicture({
  pictureId,
  initial,
}: {
  pictureId: string | null;
  initial: string;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const offerUndo = useOfferUndo();
  const [, startRemove] = useServerChange();
  const [image, setImage] = useState<HTMLImageElement>();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const choose = () =>
    chooseImage(async (file) => {
      try {
        setImage(await readImage(file));
        setOpen(true);
      } catch {
        offerUndo({ message: "This image cannot be read" });
      }
    });

  async function save(picture: Blob | null, message: string) {
    offerUndo(null);
    // The browser still has the one before.
    const response = pictureId && (await fetch(getPictureHref(pictureId)));
    const before = response ? await response.blob() : null;
    await savePictureAction(picture);
    offerUndo({
      message,
      // It is gone if it was changed on another device in the meantime.
      ...((!response || response.ok) && {
        undo: () => savePictureAction(before),
      }),
    });
  }

  return (
    <>
      {/* The same button with and without a picture, so that it keeps the focus. */}
      <button
        ref={button}
        type="button"
        aria-label={pictureId ? "Your picture" : "Add a picture"}
        title={pictureId ? "Your picture" : "Add a picture"}
        aria-haspopup={pictureId ? "menu" : undefined}
        aria-expanded={pictureId ? menuOpen : undefined}
        onClick={() => (pictureId ? setMenuOpen(true) : choose())}
        className="group/picture relative shrink-0 rounded-full transition-[scale] duration-quick active:scale-97"
      >
        <Avatar
          pictureId={pictureId}
          className="size-14 text-2xl sm:size-18 sm:text-3xl"
        >
          <span
            key={initial}
            className="animate-in duration-calm ease-settle fade-in slide-in-from-bottom-2"
          >
            {initial}
          </span>
        </Avatar>
        <span className="absolute -right-1 -bottom-1 grid size-6.5 place-items-center rounded-full border-2 border-background bg-muted text-muted-foreground transition-colors group-hover/picture:bg-accent group-hover/picture:text-foreground [&_svg]:size-3.5">
          <CameraIcon aria-hidden="true" />
        </span>
      </button>
      <Menu open={menuOpen} onOpenChange={setMenuOpen}>
        <MenuContent anchor={button} finalFocus={button}>
          <MenuItem onClick={choose}>
            <ImageUpIcon />
            Choose another one
          </MenuItem>
          <MenuItem
            onClick={() => startRemove(() => save(null, "Picture removed"))}
          >
            <Trash2Icon />
            Remove
          </MenuItem>
        </MenuContent>
      </Menu>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(open) => {
          if (!open && image) {
            URL.revokeObjectURL(image.src);
            setImage(undefined);
          }
        }}
      >
        <DialogContent
          title="Your picture"
          description="Drag the image to where it fits the circle."
          finalFocus={button}
          className="sm:max-w-sm"
        >
          {image && (
            <PictureCrop
              image={image}
              onSave={async (picture) => {
                await save(picture, "Picture saved");
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
