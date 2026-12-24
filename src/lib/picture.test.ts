import { describe, expect, it } from "vitest";

import {
  fitCrop,
  getFirstCrop,
  getSquare,
  isPicture,
  MAX_PICTURE_BYTES,
} from "./picture";

const size = { width: 400, height: 200 };

describe("isPicture", () => {
  const start = [0xff, 0xd8, 0xff, 0xe0];

  it("only takes a JPEG", () => {
    expect(isPicture(new Uint8Array(start))).toBe(true);
    expect(isPicture(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isPicture(new TextEncoder().encode("<svg>"))).toBe(false);
    expect(isPicture(new Uint8Array())).toBe(false);
  });

  it("refuses one that is too large", () => {
    const bytes = new Uint8Array(MAX_PICTURE_BYTES + 1);
    bytes.set(start);
    expect(isPicture(bytes.subarray(0, MAX_PICTURE_BYTES))).toBe(true);
    expect(isPicture(bytes)).toBe(false);
  });
});

describe("crop", () => {
  it("starts with the largest square in the middle", () => {
    expect(getSquare(size, getFirstCrop(size))).toEqual({
      left: 100,
      top: 0,
      side: 200,
    });
  });

  it("keeps the middle while zooming in", () => {
    expect(getSquare(size, { ...getFirstCrop(size), zoom: 2 })).toEqual({
      left: 150,
      top: 50,
      side: 100,
    });
  });

  it("stays inside of the image", () => {
    expect(fitCrop(size, { x: -50, y: 900, zoom: 1 })).toEqual({
      x: 100,
      y: 100,
      zoom: 1,
    });
    // Zooming out again at the edge moves it back in.
    expect(fitCrop(size, { x: 390, y: 10, zoom: 2 })).toEqual({
      x: 350,
      y: 50,
      zoom: 2,
    });
  });

  it("limits the zoom", () => {
    expect(fitCrop(size, { x: 200, y: 100, zoom: 0.5 }).zoom).toBe(1);
    expect(fitCrop(size, { x: 200, y: 100, zoom: 9 }).zoom).toBe(4);
  });
});
