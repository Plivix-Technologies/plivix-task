/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";

/** A white icon on its colour, as the apps and the things that can be made have */
export const AppTile = ({ color, size = 32, children }: { color: string; size?: number; children: ReactNode }) => (
  <span
    aria-hidden="true"
    className="grid shrink-0 place-items-center text-white"
    style={{ background: color, width: size, height: size, borderRadius: size * 0.28 }}
  >
    {children}
  </span>
);
