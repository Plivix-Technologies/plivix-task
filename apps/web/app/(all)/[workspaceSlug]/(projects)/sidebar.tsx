/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { ComponentType } from "react";
import { useParams, usePathname } from "next/navigation";
import { DocsSidebar } from "@/components/plivix/docs/docs-sidebar";
import { GoalsSidebar } from "@/components/plivix/goals/goals-sidebar";
import { OfficeSidebar } from "@/components/plivix/office/office-sidebar";
import { PlannerSidebar } from "@/components/plivix/planner/planner-sidebar";
import { ReportsSidebar } from "@/components/plivix/reports/reports-sidebar";
import { sectionOf } from "@/components/plivix/sections";
import type { TSection } from "@/components/plivix/sections";
import { HomeSidebar } from "@/components/plivix/sidebar/home-sidebar";
import { TeamsSidebar } from "@/components/plivix/teams/teams-sidebar";
import { WhiteboardsSidebar } from "@/components/plivix/whiteboards/whiteboards-sidebar";

const SIDEBARS: Partial<Record<TSection | "home", ComponentType<{ workspaceSlug: string }>>> = {
  planner: PlannerSidebar,
  office: OfficeSidebar,
  teams: TeamsSidebar,
  docs: DocsSidebar,
  whiteboards: WhiteboardsSidebar,
  goals: GoalsSidebar,
  reports: ReportsSidebar,
};

/** Each item of the rail has its own sidebar */
export function AppSidebar() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const Sidebar = SIDEBARS[sectionOf(usePathname(), workspaceSlug)];
  return Sidebar ? <Sidebar workspaceSlug={workspaceSlug} /> : <HomeSidebar />;
}
