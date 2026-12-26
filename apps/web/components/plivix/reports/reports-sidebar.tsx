/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { AnalyticsOutline, TickOutline } from "@makeplane/propel/icons";
import { useAnalyticsTabs } from "@/components/analytics/use-analytics-tabs";
import { useAnalytics } from "@/hooks/store/use-analytics";
import { useProject } from "@/hooks/store/use-project";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { SpaceAvatar } from "../space-avatar";

/** The reports, and the spaces that they count */
export const ReportsSidebar = observer(function ReportsSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const tabId = useParams().tabId?.toString();
  const tabs = useAnalyticsTabs(workspaceSlug);
  const { joinedProjectIds, getPartialProjectById } = useProject();
  const { selectedProjects, updateSelectedProjects } = useAnalytics();
  const spaces = joinedProjectIds.flatMap((id) => getPartialProjectById(id) ?? []);
  const url = `/${workspaceSlug}/analytics`;

  const toggle = (id: string) =>
    updateSelectedProjects(
      selectedProjects.includes(id) ? selectedProjects.filter((row) => row !== id) : [...selectedProjects, id]
    );

  return (
    <SectionSidebar title="Reports">
      <div className="flex flex-col gap-0.5">
        {tabs.map(({ key, label }, index) => (
          <SidebarRow
            key={key}
            href={`${url}/${key}`}
            icon={<AnalyticsOutline className="size-4" />}
            label={label}
            isActive={tabId ? tabId === key : index === 0}
          />
        ))}
      </div>
      <SidebarGroup id="report_spaces" title="Spaces in the report">
        <SidebarRow
          href="#"
          icon={!selectedProjects.length && <TickOutline className="size-4" />}
          label="All spaces"
          isActive={!selectedProjects.length}
          onClick={() => updateSelectedProjects([])}
        />
        {spaces.map((space) => (
          <SidebarRow
            key={space.id}
            href="#"
            icon={
              selectedProjects.includes(space.id) ? (
                <TickOutline className="size-4" />
              ) : (
                <SpaceAvatar id={space.id} name={space.name} logo={space.logo_props} size={20} />
              )
            }
            label={space.name}
            isActive={selectedProjects.includes(space.id)}
            onClick={() => toggle(space.id)}
          />
        ))}
        {!spaces.length && <SidebarNote>No spaces yet</SidebarNote>}
      </SidebarGroup>
    </SectionSidebar>
  );
});
