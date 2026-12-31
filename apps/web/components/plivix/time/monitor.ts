/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserPermissions } from "@/hooks/store/user";

/** Address of Plivix Monitor. Everything about time stays hidden while it is empty. */
export const TIME_TRACKING_URL = (import.meta.env.VITE_TIME_TRACKING_URL ?? "").replace(/\/+$/, "");

/** Whoever records time, which guests don't. Use it in a component wrapped in `observer`. */
export const useIsTimerShown = () => {
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  return !!TIME_TRACKING_URL && isMember;
};

/** Only the owner of the workspace decides who sees whose time. Use it in a component wrapped in `observer`. */
export const useIsTimeAccessShown = () => {
  const { currentWorkspace } = useWorkspace();
  const { data: me } = useUser();
  // The API gives the id here, although the type says that it is a person
  const owner = currentWorkspace?.owner as unknown;
  return !!TIME_TRACKING_URL && !!me && owner === me.id;
};
