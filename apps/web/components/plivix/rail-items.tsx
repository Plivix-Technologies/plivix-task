/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useParams, usePathname } from "next/navigation";
import {
  AnalyticsOutline,
  BuildingOutline,
  CalendarOutline,
  HomeOutline,
  FlagOutline,
  MembersOutline,
  PagesOutline,
  TimeTrackingOutline,
  PresentationOutline,
} from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import type { AppSidebarItemData } from "@/components/sidebar/sidebar-item";
import { useUserPermissions } from "@/hooks/store/user";

/** Address of Plivix Monitor. The item stays hidden while it is empty. */
const TIME_TRACKING_URL = (import.meta.env.VITE_TIME_TRACKING_URL ?? "").replace(/\/+$/, "");

/** The items of the narrow bar on the left. Use it in a component wrapped in `observer`. */
export const useRailItems = (): (AppSidebarItemData & { shouldRender: boolean })[] => {
  const { workspaceSlug } = useParams();
  const pathname = usePathname();
  const { allowPermissions } = useUserPermissions();
  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);

  const sections = [
    { label: "Planner", path: "/planner", Icon: CalendarOutline, shouldRender: isMember },
    { label: "Office", path: "/office", Icon: BuildingOutline, shouldRender: isMember },
    { label: "Teams", path: "/teams", Icon: MembersOutline, shouldRender: isMember },
    { label: "Docs", path: "/docs", Icon: PagesOutline, shouldRender: true },
    { label: "Whiteboards", path: "/whiteboards", Icon: PresentationOutline, shouldRender: isMember },
    { label: "Goals", path: "/goals", Icon: FlagOutline, shouldRender: isMember },
    { label: "Reports", path: "/analytics", Icon: AnalyticsOutline, shouldRender: isMember },
  ];
  const isInSection = (path: string) => pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`);
  const isElsewhere = isInSection("/settings") || sections.some(({ path }) => isInSection(path));

  return [
    {
      label: "Home",
      icon: <HomeOutline className="size-5" />,
      href: `${base}/`,
      isActive: !isElsewhere,
      shouldRender: true,
    },
    ...sections.map(({ label, path, Icon, shouldRender }) => ({
      label,
      icon: <Icon className="size-5" />,
      href: `${base}${path}`,
      isActive: isInSection(path),
      shouldRender,
    })),
    {
      label: "Time",
      icon: <TimeTrackingOutline className="size-5" />,
      href: `${TIME_TRACKING_URL}${isAdmin ? "/guide" : "/start"}`,
      isExternal: true,
      shouldRender: !!TIME_TRACKING_URL && isMember,
    },
  ];
};
