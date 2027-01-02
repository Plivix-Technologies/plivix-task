/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef } from "react";
import { useCountUp } from "../motion/use-count-up";
import { burst, isStill, openLayer } from "../motion/task-motion";
import { percentOf } from "./use-goals";

/** How far a goal is, as a ring in its color with the number in it. The ring fills up, and a reached goal is a feast. */
export function ProgressCircle({ progress, color, size = 64 }: { progress: number; color: string; size?: number }) {
  const percent = percentOf(progress);
  const shown = useCountUp(percent);
  const ring = useRef<HTMLDivElement>(null);
  const last = useRef(percent);

  useEffect(() => {
    const hasReached = percent >= 100 && last.current < 100;
    last.current = percent;
    const box = ring.current?.getBoundingClientRect();
    if (!hasReached || !box || isStill()) return;
    const timer = setTimeout(
      () => burst(openLayer(1500), box.left + box.width / 2, box.top + box.height / 2, size * 1.3, 18),
      600
    );
    return () => clearTimeout(timer);
  }, [percent, size]);

  return (
    <div
      ref={ring}
      role="img"
      aria-label={`${percent}% done`}
      className="relative grid shrink-0 place-items-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="none" strokeWidth="4" className="stroke-(--bg-layer-3)" />
        {shown > 0 && (
          <circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${shown} 100`}
            stroke={color}
          />
        )}
      </svg>
      <span className="text-primary tabular-nums" style={{ fontSize: size / 4.5, fontWeight: 600 }}>
        {shown}%
      </span>
    </div>
  );
}
