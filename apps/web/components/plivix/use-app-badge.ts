/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect } from "react";

/** The number on the icon of the installed app, where the phone or computer has one. */
export const useAppBadge = (count: number) => {
  useEffect(() => {
    if (!("setAppBadge" in navigator)) return;
    // Safari refuses until notifications are allowed
    (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
  }, [count]);
};
