/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { usePathname, useSearchParams } from "next/navigation";
import { HierarchyOutline, MembersOutline } from "@makeplane/propel/icons";
import { useMember } from "@/hooks/store/use-member";
import { PersonAvatar } from "../office/parts";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { TeamDialog } from "./team-dialog";
import { useTeams } from "./use-teams";

export const TeamsSidebar = observer(function TeamsSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const teamId = useSearchParams().get("team");
  const isOrgChart = usePathname().includes("/teams/org-chart");
  const {
    getUserDetails,
    workspace: { workspaceMemberIds },
  } = useMember();
  const { teams, refresh } = useTeams(workspaceSlug);
  const [isOpen, setIsOpen] = useState(false);
  const url = `/${workspaceSlug}/teams`;

  return (
    <SectionSidebar title="Teams" create={{ label: "New team", onClick: () => setIsOpen(true) }}>
      <TeamDialog
        workspaceSlug={workspaceSlug}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={() => void refresh()}
      />
      <SidebarRow
        href={url}
        icon={<MembersOutline className="size-4" />}
        label="All teams"
        count={teams?.length}
        isActive={!teamId && !isOrgChart}
      />
      <SidebarRow
        href={`${url}/org-chart`}
        icon={<HierarchyOutline className="size-4" />}
        label="Org chart"
        isActive={isOrgChart}
      />
      <SidebarGroup id="teams" title="Teams">
        {teams?.map((team) => (
          <SidebarRow
            key={team.id}
            href={`${url}?team=${team.id}`}
            icon={
              <span
                className="grid size-5 place-items-center rounded-md text-[11px] font-semibold text-white uppercase"
                style={{ backgroundColor: team.color }}
              >
                {team.name[0]}
              </span>
            }
            label={team.name}
            count={team.member_ids.length}
            isActive={teamId === team.id}
          />
        ))}
        {teams?.length === 0 && <SidebarNote>No teams yet</SidebarNote>}
      </SidebarGroup>
      <SidebarGroup id="people" title="People">
        {workspaceMemberIds?.map((id) => (
          <SidebarRow
            key={id}
            href={`/${workspaceSlug}/profile/${id}/assigned`}
            icon={<PersonAvatar id={id} size="xs" />}
            label={getUserDetails(id)?.display_name ?? "Someone"}
          />
        ))}
      </SidebarGroup>
    </SectionSidebar>
  );
});
