/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useMember } from "@/hooks/store/use-member";
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUser, useUserPermissions } from "@/hooks/store/user";

/** Admins edit everyone who is still here. The details of the workspace's owner are the owner's to change. */
export const useCanEditPerson = () => {
  const { allowPermissions } = useUserPermissions();
  const { currentWorkspace } = useWorkspace();
  const { data: me } = useUser();
  const { workspace } = useMember();
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  // The type says that the owner is a user, the server sends the id
  const ownerId = currentWorkspace?.owner as unknown as string | undefined;
  return (id: string | undefined) =>
    isAdmin &&
    !!id &&
    (id !== ownerId || id === me?.id) &&
    !!workspace.memberMap?.[id] &&
    workspace.memberMap[id].is_active !== false;
};
