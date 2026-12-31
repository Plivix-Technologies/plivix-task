/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { usePathname, useSearchParams } from "next/navigation";
import { useCall } from "./call";

/** The address of the floor while the person is in a room. Without it, the office page shows only that room. */
export const floorUrl = (workspaceSlug: string) => `/${workspaceSlug}/office/?floor=1`;

/** Whether the page is the room that the person is in, with nothing of the office next to it */
export const useIsRoomShown = (workspaceSlug: string) => {
  const isOfficePage = usePathname().replace(/\/$/, "") === `/${workspaceSlug}/office`;
  const isFloor = useSearchParams().has("floor");
  const { call: current } = useCall();
  return isOfficePage && !isFloor && current?.workspaceSlug === workspaceSlug;
};
