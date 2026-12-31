/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

/** The square part of a picture that is kept, in pixels of the picture. */
export type TCropArea = { left: number; top: number; size: number };

/** Where the picture is in its square frame. The frame is 1 wide, x and y are how far the middles are apart. */
export type TCropView = { x: number; y: number; zoom: number };

export const MAX_ZOOM = 4;
export const START_VIEW: TCropView = { x: 0, y: 0, zoom: 1 };
const LARGEST_SIDE = 512;

const between = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/** Width and height of the picture in the frame. At zoom 1 its short side fills the frame. */
export const sizeInFrame = (width: number, height: number, zoom: number) => {
  const short = Math.min(width, height);
  return { width: (width / short) * zoom, height: (height / short) * zoom };
};

/** Keeps the frame filled: the picture can't be zoomed out or dragged so far that an edge shows. */
export const keepInFrame = (view: TCropView, width: number, height: number): TCropView => {
  const zoom = between(view.zoom, 1, MAX_ZOOM);
  const shown = sizeInFrame(width, height, zoom);
  const roomX = (shown.width - 1) / 2;
  const roomY = (shown.height - 1) / 2;
  return { x: between(view.x, -roomX, roomX), y: between(view.y, -roomY, roomY), zoom };
};

/** Zooms while the point under the pointer stays where it is. The point is measured from the middle of the frame. */
export const zoomAt = (view: TCropView, zoom: number, x: number, y: number): TCropView => {
  const next = between(zoom, 1, MAX_ZOOM);
  const change = next / view.zoom;
  return { x: x - (x - view.x) * change, y: y - (y - view.y) * change, zoom: next };
};

export const areaOf = (view: TCropView, width: number, height: number): TCropArea => {
  const shown = sizeInFrame(width, height, view.zoom);
  const size = width / shown.width;
  return {
    left: between((shown.width / 2 - view.x - 0.5) * size, 0, width - size),
    top: between((shown.height / 2 - view.y - 0.5) * size, 0, height - size),
    size,
  };
};

/** The chosen part as a small square file. A JPEG stays one, all others become PNG, which keeps what is see-through. */
export const cropPicture = async (file: File, picture: HTMLImageElement, area: TCropArea): Promise<File> => {
  const side = Math.max(1, Math.min(LARGEST_SIDE, Math.round(area.size)));
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't crop pictures.");
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, area.left, area.top, area.size, area.size, 0, 0, side, side);
  const type = file.type === "image/jpeg" || file.type === "image/jpg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.92);
  });
  if (!blob) throw new Error("The picture could not be cropped.");
  const name = file.name.replace(/\.[^.]*$/, "") || "picture";
  return new File([blob], `${name}.${type === "image/jpeg" ? "jpg" : "png"}`, { type });
};
