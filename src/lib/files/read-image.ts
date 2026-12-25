import { getSquare, PICTURE_SIZE, type Crop } from "@/lib/account/picture";

/** Asks for an image, for example from the camera of a phone. */
export function chooseImage(onChoose: (file: File) => void) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.onchange = () => {
    const file = input.files?.[0];
    if (file) {
      onChoose(file);
    }
  };
  input.click();
}

/** Fails if the browser cannot show it. Release its `src` with `URL.revokeObjectURL()`. */
export async function readImage(file: Blob): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    if (image.naturalWidth === 0 || image.naturalHeight === 0) {
      throw new Error("The image has no size.");
    }
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
  return image;
}

/**
 * Cuts out a part as a small JPEG. Drawing it anew also leaves out what a camera writes
 * into its files, such as the place.
 */
export async function cutOut(
  image: HTMLImageElement,
  crop: Crop,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_SIZE;
  canvas.height = PICTURE_SIZE;
  const context = canvas.getContext("2d")!;
  // Whatever can be seen through would become black.
  context.fillStyle = "white";
  context.fillRect(0, 0, PICTURE_SIZE, PICTURE_SIZE);
  context.imageSmoothingQuality = "high";
  const { naturalWidth: width, naturalHeight: height } = image;
  const { left, top, side } = getSquare({ width, height }, crop);
  context.drawImage(
    image,
    left,
    top,
    side,
    side,
    0,
    0,
    PICTURE_SIZE,
    PICTURE_SIZE,
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  if (!blob) {
    throw new Error("The image could not be cut out.");
  }
  return blob;
}
