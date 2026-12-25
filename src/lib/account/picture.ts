/** The width and height of a picture of a user. */
export const PICTURE_SIZE = 384;
/** In bytes. Far more than a JPEG of that size takes. The database checks it too. */
export const MAX_PICTURE_BYTES = 512_000;
export const MAX_ZOOM = 4;

export const getPictureHref = (id: string) => `/api/picture/${id}`;

/** Whether these are the bytes of a JPEG, which is all that the browser sends. */
export const isPicture = (bytes: Uint8Array) =>
  bytes.length <= MAX_PICTURE_BYTES &&
  bytes[0] === 0xff &&
  bytes[1] === 0xd8 &&
  bytes[2] === 0xff;

export type Size = { width: number; height: number };

/** A square part of an image: where its middle is, and how much larger it is shown. */
export type Crop = { x: number; y: number; zoom: number };

/** The largest square in the middle. */
export const getFirstCrop = ({ width, height }: Size): Crop => ({
  x: width / 2,
  y: height / 2,
  zoom: 1,
});

/** The place of the square in the image. */
export function getSquare({ width, height }: Size, { x, y, zoom }: Crop) {
  const side = Math.min(width, height) / zoom;
  return { left: x - side / 2, top: y - side / 2, side };
}

/** The nearest crop that has nothing from outside of the image. */
export function fitCrop(size: Size, crop: Crop): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const half = Math.min(size.width, size.height) / zoom / 2;
  const fit = (middle: number, length: number) =>
    Math.min(length - half, Math.max(half, middle));
  return { x: fit(crop.x, size.width), y: fit(crop.y, size.height), zoom };
}
