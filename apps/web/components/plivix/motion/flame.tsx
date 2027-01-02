/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { cn } from "@plane/utils";

/** The flame of a streak. Gray when nothing was finished yet today. */
export function Flame({ isLit = true, className }: { isLit?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 28" aria-hidden="true" className={cn("w-auto shrink-0", isLit && "plivix-flame", className)}>
      <path
        d="M13 1c1 5 9 8 9 16 0 6-4.5 10-10 10S2 23 2 17c0-4 2-7 4-9 0 2 1 4 3 4 2-3 1-7 4-11z"
        fill={isLit ? "#ff8a1f" : "var(--bg-layer-3)"}
      />
      <path
        d="M12.5 13c.5 3 4 4.5 4 8 0 2.5-2 4.5-4.5 4.5S7.5 23.5 7.5 21c0-2 1-3 2-4 .5 1 1 1 1.5 1 1-1 .5-3 1.5-5z"
        fill={isLit ? "#ffd23f" : "var(--bg-layer-1)"}
      />
    </svg>
  );
}
