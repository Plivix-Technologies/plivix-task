/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { useIsPhone } from "./use-is-phone";

/** The same as --plivix-frame in plivix.css */
const LIGHT = "#2c2163";
const DARK = "#0e0d11";
const DARK_PHONE = "#201f24";

/**
 * The title bar of the installed app takes the colour of the top bar. The page itself can only follow the theme of the
 * device, so this makes it follow the theme that is chosen in the app.
 */
export function TitleBarColour() {
  const { resolvedTheme } = useTheme();
  const isPhone = useIsPhone();

  useEffect(() => {
    if (!resolvedTheme) return;
    const colour = resolvedTheme.includes("dark") ? (isPhone ? DARK_PHONE : DARK) : LIGHT;
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute("content", colour));
  }, [resolvedTheme, isPhone]);

  return null;
}
