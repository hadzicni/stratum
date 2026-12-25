"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import { ZoomInIcon, ZoomOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DialogActions, DialogClose } from "@/components/ui/dialog";
import {
  fitCrop,
  getFirstCrop,
  getSquare,
  MAX_ZOOM,
  type Crop,
} from "@/lib/account/picture";
import { describeFailure } from "@/lib/failure";
import { cutOut } from "@/lib/files/read-image";

/** How far an arrow key moves the image, as a part of what is shown. */
const STEP = 0.05;

const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Moves an image behind a circle, which shows what becomes the picture. */
export function PictureCrop({
  image,
  onSave,
}: {
  image: HTMLImageElement;
  onSave: (picture: Blob) => Promise<void>;
}) {
  const size = { width: image.naturalWidth, height: image.naturalHeight };
  const [crop, setCrop] = useState(() => getFirstCrop(size));
  const [error, setError] = useState<string>();
  const [pending, startSave] = useTransition();
  const pointer = useRef<{ id: number; x: number; y: number }>(undefined);
  const { left, top, side } = getSquare(size, crop);

  const change = (next: (crop: Crop) => Partial<Crop>) =>
    setCrop((crop) => fitCrop(size, { ...crop, ...next(crop) }));

  /** Moves the image by parts of what is shown. */
  const move = (x: number, y: number) =>
    change((crop) => {
      const { side } = getSquare(size, crop);
      return { x: crop.x - x * side, y: crop.y - y * side };
    });

  function handleKeyDown(event: KeyboardEvent) {
    const arrow = ARROWS[event.key];
    if (arrow && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      move(arrow[0] * STEP, arrow[1] * STEP);
    }
  }

  return (
    <>
      <div
        role="group"
        aria-label="Image. The arrow keys move it."
        tabIndex={0}
        // The sheet on a phone would leave with it.
        data-base-ui-swipe-ignore=""
        className="relative mx-auto aspect-square w-full max-w-[min(100%,48dvh)] cursor-grab touch-none overflow-hidden rounded-lg bg-muted select-none active:cursor-grabbing"
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0) {
            event.currentTarget.setPointerCapture(event.pointerId);
            const { pointerId: id, clientX: x, clientY: y } = event;
            pointer.current = { id, x, y };
          }
        }}
        onPointerMove={(event) => {
          const last = pointer.current;
          if (last?.id === event.pointerId) {
            const { width } = event.currentTarget.getBoundingClientRect();
            const { pointerId: id, clientX: x, clientY: y } = event;
            move((x - last.x) / width, (y - last.y) / width);
            pointer.current = { id, x, y };
          }
        }}
        onLostPointerCapture={() => {
          pointer.current = undefined;
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- It is only in the browser. */}
        <img
          src={image.src}
          alt=""
          draggable={false}
          // White where it can be seen through, as in the picture that is saved.
          className="pointer-events-none absolute max-w-none bg-white"
          style={{
            left: `${(-left / side) * 100}%`,
            top: `${(-top / side) * 100}%`,
            width: `${(size.width / side) * 100}%`,
            height: `${(size.height / side) * 100}%`,
          }}
        />
        <span className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_50vmax_color-mix(in_oklab,var(--popover),transparent_25%)] inset-ring inset-ring-foreground/15" />
      </div>
      <label className="flex items-center gap-3 text-muted-foreground [&_svg]:size-4 [&_svg]:shrink-0">
        <ZoomOutIcon aria-hidden="true" />
        <input
          type="range"
          aria-label="Zoom"
          aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={({ currentTarget }) => {
            const zoom = currentTarget.valueAsNumber;
            change(() => ({ zoom }));
          }}
          className="slider"
        />
        <ZoomInIcon aria-hidden="true" />
      </label>
      <p role="alert" className="text-sm text-destructive empty:hidden">
        {error}
      </p>
      <DialogActions>
        <DialogClose render={<Button variant="ghost" />} disabled={pending}>
          Cancel
        </DialogClose>
        <Button
          disabled={pending}
          onClick={() =>
            startSave(async () => {
              setError(undefined);
              try {
                await onSave(await cutOut(image, crop));
              } catch (error) {
                setError(describeFailure(error));
              }
            })
          }
        >
          Save
        </Button>
      </DialogActions>
    </>
  );
}
