/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ComponentProps } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import type { IconSvgElement } from "@hugeicons/react";

type Props = Omit<ComponentProps<"svg">, "ref" | "strokeWidth"> & {
  icon: IconSvgElement;
  /** Solid instead of only a line */
  isFilled?: boolean;
};

/**
 * One Hugeicons icon that behaves like an icon of propel: as large as the text around it until a class such as
 * `size-4` says otherwise, never squeezed in a row, and silent for screen readers unless it has a name.
 */
export function HugeIcon({ icon, isFilled = false, className, fill: _fill, ...props }: Props) {
  return (
    <HugeiconsIcon
      aria-hidden={props["aria-label"] ? undefined : "true"}
      {...props}
      icon={icon}
      size="1em"
      width={props.width ?? "1em"}
      height={props.height ?? "1em"}
      strokeWidth={1.5}
      fill={isFilled ? "currentColor" : "none"}
      className={className ? `shrink-0 ${className}` : "shrink-0"}
    />
  );
}
