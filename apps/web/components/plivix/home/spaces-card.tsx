/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { useRouter } from "next/navigation";
import { AddOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useProject } from "@/hooks/store/use-project";
import { useUserPermissions } from "@/hooks/store/user";
import { SpaceAvatar } from "../space-avatar";
import { HomeCard, HomeCardEmpty, HomeRow } from "./card";

export const SpacesCard = observer(function SpacesCard({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useRouter();
  const { joinedProjectIds, getProjectById } = useProject();
  const { toggleCreateProjectModal } = useCommandPalette();
  const { allowPermissions } = useUserPermissions();
  const canCreate = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE
  );

  return (
    <HomeCard
      title="Spaces"
      actions={
        canCreate && (
          <button
            type="button"
            onClick={() => toggleCreateProjectModal(true)}
            className="flex items-center gap-1 text-caption-md-medium text-accent-primary hover:underline"
          >
            <AddOutline className="size-3.5" />
            New space
          </button>
        )
      }
    >
      {!joinedProjectIds.length && (
        <HomeCardEmpty art="spaces">Work starts in a space: one for each team or client.</HomeCardEmpty>
      )}
      {joinedProjectIds.map((id) => {
        const space = getProjectById(id);
        if (!space) return null;
        return (
          <HomeRow
            key={id}
            icon={<SpaceAvatar id={id} name={space.name} logo={space.logo_props} size={20} />}
            name={space.name}
            onClick={() => router.push(`/${workspaceSlug}/projects/${id}/issues`)}
          />
        );
      })}
    </HomeCard>
  );
});
