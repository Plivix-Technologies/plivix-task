/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import * as React from "react";

export type PlaneLogoProps = Omit<React.ComponentPropsWithoutRef<"svg">, "color">;

/**
 * The white P of Plivix on its black tile, for small spaces where the name isn't shown. Where it is, use the long
 * logo, PlaneLockup. It keeps Plane's component name so that newer Plane releases merge easily.
 */
export function PlaneLogo({ width = "28", height = "28", ...props }: PlaneLogoProps) {
  return (
    <svg
      role="img"
      aria-label="Plivix Tasks"
      {...props}
      width={width}
      height={height}
      viewBox="0 0 2048 2048"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="2048" height="2048" rx="460" fill="#080808" />
      <path
        fill="#fff"
        d="M936 424 1342 658V948L936 718ZM708 692 1060 901V1624L708 1416ZM1342 948V1309L1102 1171V1059Z"
      />
    </svg>
  );
}
