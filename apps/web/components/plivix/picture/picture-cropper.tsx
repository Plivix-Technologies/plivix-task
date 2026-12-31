/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { KeyboardEvent, PointerEvent, RefObject } from "react";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { AddOutline, MinusOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { areaOf, cropPicture, keepInFrame, MAX_ZOOM, sizeInFrame, START_VIEW, zoomAt } from "./crop";
import type { TCropView } from "./crop";

export type TPictureCropperHandle = { crop: () => Promise<File> };

type Props = {
  file: File;
  shape: "circle" | "square";
  disabled: boolean;
  handle: RefObject<TPictureCropperHandle | null>;
  onUnreadable: () => void;
};

const STEP = 0.02;

/** Drag to move, wheel, pinch or slider to zoom. What is inside the outline is what gets saved. */
export function PictureCropper(props: Props) {
  const { file, shape, disabled, handle, onUnreadable } = props;
  // states
  const [url, setUrl] = useState<string>();
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const [view, setView] = useState<TCropView>(START_VIEW);
  // refs
  const frameRef = useRef<HTMLDivElement>(null);
  const pictureRef = useRef<HTMLImageElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    setNatural(undefined);
    setView(START_VIEW);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  useImperativeHandle(handle, () => ({
    crop: async () => {
      if (!pictureRef.current || !natural) throw new Error("The picture is still opening. Please try again.");
      return cropPicture(file, pictureRef.current, areaOf(view, natural.width, natural.height));
    },
  }));

  const change = (next: (view: TCropView) => TCropView) => {
    if (!natural || disabled) return;
    setView((current) => keepInFrame(next(current), natural.width, natural.height));
  };

  /** A place on the screen, measured from the middle of the frame, where the frame is 1 wide. */
  const inFrame = (x: number, y: number) => {
    const box = frameRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    return { x: (x - box.left) / box.width - 0.5, y: (y - box.top) / box.height - 0.5 };
  };

  // React listens to the wheel passively, so the page behind would scroll too
  const wheelRef = useRef<(event: WheelEvent) => void>(undefined);
  wheelRef.current = (event) => {
    event.preventDefault();
    const at = inFrame(event.clientX, event.clientY);
    change((current) => zoomAt(current, current.zoom * Math.exp(-event.deltaY / 500), at.x, at.y));
  };
  useEffect(() => {
    const frame = frameRef.current;
    const onWheel = (event: WheelEvent) => wheelRef.current?.(event);
    frame?.addEventListener("wheel", onWheel, { passive: false });
    return () => frame?.removeEventListener("wheel", onWheel);
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, inFrame(event.clientX, event.clientY));
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const now = inFrame(event.clientX, event.clientY);
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    fingers.current.set(event.pointerId, now);
    if (!other) {
      change((current) => ({ ...current, x: current.x + now.x - before.x, y: current.y + now.y - before.y }));
      return;
    }
    const spread = Math.hypot(before.x - other.x, before.y - other.y);
    if (spread === 0) return;
    const closer = Math.hypot(now.x - other.x, now.y - other.y) / spread;
    change((current) => {
      const zoomed = zoomAt(current, current.zoom * closer, (now.x + other.x) / 2, (now.y + other.y) / 2);
      return { ...zoomed, x: zoomed.x + (now.x - before.x) / 2, y: zoomed.y + (now.y - before.y) / 2 };
    });
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    fingers.current.delete(event.pointerId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    const move = moves[event.key];
    if (move) change((current) => ({ ...current, x: current.x + move[0], y: current.y + move[1] }));
    else if (event.key === "+" || event.key === "=") change((current) => zoomAt(current, current.zoom + 0.1, 0, 0));
    else if (event.key === "-") change((current) => zoomAt(current, current.zoom - 0.1, 0, 0));
    else return;
    event.preventDefault();
  };

  const shown = natural ? sizeInFrame(natural.width, natural.height, view.zoom) : undefined;
  const zoomBy = (step: number) => change((current) => zoomAt(current, current.zoom + step, 0, 0));

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div
        ref={frameRef}
        role="application"
        aria-label="Position of the picture. Drag it, or use the arrow keys to move it and plus and minus to zoom."
        tabIndex={0}
        className={cn(
          "relative aspect-square w-full max-w-[clamp(10rem,33dvh,20rem)] touch-none overflow-hidden rounded-lg bg-layer-2 select-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:outline-none",
          disabled ? "cursor-default" : "cursor-grab active:cursor-grabbing"
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={handleKeyDown}
      >
        {url && (
          <img
            ref={pictureRef}
            src={url}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={
              shown
                ? {
                    width: `${shown.width * 100}%`,
                    height: `${shown.height * 100}%`,
                    left: `${(0.5 + view.x - shown.width / 2) * 100}%`,
                    top: `${(0.5 + view.y - shown.height / 2) * 100}%`,
                  }
                : { opacity: 0 }
            }
            onLoad={(event) => {
              const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
              if (width > 0 && height > 0) setNatural({ width, height });
              else onUnreadable();
            }}
            onError={onUnreadable}
          />
        )}
        {/* The shadow darkens what is cut off */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 border-2 border-white/80 shadow-[0_0_0_999px_rgb(0_0_0/55%)]",
            shape === "circle" ? "rounded-full" : "rounded-lg"
          )}
        />
      </div>
      <div className="flex w-full max-w-80 items-center gap-2 text-secondary">
        <button
          type="button"
          aria-label="Zoom out"
          className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-layer-transparent-hover disabled:opacity-50"
          disabled={disabled || view.zoom <= 1}
          onClick={() => zoomBy(-0.25)}
        >
          <MinusOutline className="size-4" />
        </button>
        <input
          type="range"
          aria-label="Zoom"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={view.zoom}
          disabled={disabled}
          className="h-8 w-full cursor-pointer"
          style={{ accentColor: "var(--bg-accent-primary)" }}
          onChange={(event) => {
            const zoom = Number(event.target.value);
            change((current) => zoomAt(current, zoom, 0, 0));
          }}
        />
        <button
          type="button"
          aria-label="Zoom in"
          className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-layer-transparent-hover disabled:opacity-50"
          disabled={disabled || view.zoom >= MAX_ZOOM}
          onClick={() => zoomBy(0.25)}
        >
          <AddOutline className="size-4" />
        </button>
      </div>
    </div>
  );
}
