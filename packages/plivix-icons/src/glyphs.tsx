/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ComponentProps } from "react";
import bookmark from "@hugeicons/core-free-icons/Bookmark02Icon";
import filterLines from "@hugeicons/core-free-icons/ListFilterIcon";
import forward from "@hugeicons/core-free-icons/ArrowMoveUpRightIcon";
import send from "@hugeicons/core-free-icons/SentIcon";
import stop from "@hugeicons/core-free-icons/StopCircleIcon";
import textFormat from "@hugeicons/core-free-icons/TextFontIcon";
import type { IconSvgElement } from "@hugeicons/react";
import { HugeIcon } from "./icon";

/** Icons that propel has no name for. They take the same props as the ones of propel. */
const glyph = (icon: IconSvgElement) =>
  function Glyph(props: Omit<ComponentProps<typeof HugeIcon>, "icon">) {
    return <HugeIcon {...props} icon={icon} />;
  };

export const BookmarkGlyph = glyph(bookmark);
export const FilterLinesGlyph = glyph(filterLines);
export const ForwardGlyph = glyph(forward);
export const SendGlyph = glyph(send);
export const StopGlyph = glyph(stop);
export const FormatGlyph = glyph(textFormat);
