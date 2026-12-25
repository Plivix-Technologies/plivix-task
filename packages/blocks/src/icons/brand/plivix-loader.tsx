/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ComponentPropsWithoutRef } from "react";

const VIEW_BOX = "688 404 674 1241";

/** When the turn now on screen began, and when a loader was last on screen (ms, document timeline). */
let turnStart: number | null = null;
let lastSeen = Number.NEGATIVE_INFINITY;

const now = () => Number(document.timeline?.currentTime ?? 0);

/**
 * An app often swaps one loading state for the next. Without this, each new loader would start its
 * turn again and the logo would jump. A loader that follows another within a second carries on from
 * the same point; any other starts from the resting logo.
 */
function keepTurning(element: HTMLSpanElement | null) {
  if (!element) return;
  const animations = element.getAnimations?.({ subtree: true }) ?? [];
  if (animations.length === 0) return;

  if (turnStart === null || now() - lastSeen > 1000) {
    const running = animations[0].startTime;
    turnStart = running === null ? now() : Number(running);
  }
  for (const animation of animations) animation.startTime = turnStart;
  lastSeen = Number.POSITIVE_INFINITY;

  return () => {
    lastSeen = now();
  };
}

export type PlivixLoaderProps = Omit<ComponentPropsWithoutRef<"span">, "children"> & {
  /** What screen readers say. Pass a translated text. */
  label?: string;
};

/**
 * The Plivix mark, turning on its black tile, for loading states. Set the size with a height class (h-5 to h-40); the
 * tile is as wide. People who prefer reduced motion see the still logo. Needs plivix-loader.css.
 */
export function PlivixLoader({ className, label = "Loading", ...props }: PlivixLoaderProps) {
  return (
    <span
      {...props}
      ref={keepTurning}
      role="status"
      aria-label={label}
      className={className ? `plivix-loader ${className}` : "plivix-loader"}
    >
      <svg className="plivix-loader-stem" viewBox={VIEW_BOX} aria-hidden="true">
        <polygon points="708,692 1060,901 1060,1624 708,1416" />
      </svg>
      <svg className="plivix-loader-top" viewBox={VIEW_BOX} aria-hidden="true">
        <polygon points="936,424 1342,658 1342,948 936,718" />
      </svg>
      <svg className="plivix-loader-tail" viewBox={VIEW_BOX} aria-hidden="true">
        <polygon points="1342,948 1342,1309 1102,1171 1102,1059" />
      </svg>
    </span>
  );
}
