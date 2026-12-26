/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useUserPermissions } from "@/hooks/store/user";
import { SectionSidebar } from "./section-sidebar";
import { SpacesTree } from "./spaces-tree";

/** Only the spaces, with their folders and lists */
export const SpacesSidebar = observer(function SpacesSidebar() {
  const { toggleCreateProjectModal } = useCommandPalette();
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  return (
    <SectionSidebar
      title="Spaces"
      create={isMember && { label: "New space", onClick: () => toggleCreateProjectModal(true) }}
    >
      <SpacesTree hasTitle={false} />
    </SectionSidebar>
  );
});
