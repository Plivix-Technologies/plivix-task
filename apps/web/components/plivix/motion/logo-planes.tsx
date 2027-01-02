/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { cn } from "@plane/utils";
import { PLANES } from "./task-motion";

const NAMES = ["stem", "top", "tail"];

type Props = { className?: string; /** Of the stem, the top and the tail */ colors: [string, string, string] };

/** The mark of the logo, whose three planes unfold once when it appears. Set the size with a height class. */
export function LogoPlanes({ className, colors }: Props) {
  return (
    <span aria-hidden="true" className={cn("plivix-planes", className)}>
      {PLANES.points.map((points, index) => (
        <svg key={points} viewBox={PLANES.box} className={`plivix-plane-${NAMES[index]}`}>
          <polygon points={points} fill={colors[index]} />
        </svg>
      ))}
    </span>
  );
}
