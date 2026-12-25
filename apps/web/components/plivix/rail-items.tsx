/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useParams, usePathname } from "next/navigation";
import { PresentationOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import {
  AnimatedAnalytics,
  AnimatedBuilding,
  AnimatedCalendar,
  AnimatedFile,
  AnimatedFlag,
  AnimatedHome,
  AnimatedIcon,
  AnimatedPeople,
  AnimatedTimer,
} from "@plivix/icons/animated";
import type { AppSidebarItemData } from "@/components/sidebar/sidebar-item";
import { useUserPermissions } from "@/hooks/store/user";
import { TIME_TRACKING_URL } from "./time/monitor";

/** The items of the narrow bar on the left. Use it in a component wrapped in `observer`. */
export const useRailItems = (): (AppSidebarItemData & { shouldRender: boolean })[] => {
  const { workspaceSlug } = useParams();
  const pathname = usePathname();
  const { allowPermissions } = useUserPermissions();
  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);

  const sections = [
    { label: "Planner", path: "/planner", glyph: AnimatedCalendar, shouldRender: isMember },
    { label: "Office", path: "/office", glyph: AnimatedBuilding, shouldRender: isMember },
    { label: "Teams", path: "/teams", glyph: AnimatedPeople, shouldRender: isMember },
    { label: "Docs", path: "/docs", glyph: AnimatedFile, shouldRender: true },
    { label: "Whiteboards", path: "/whiteboards", glyph: undefined, shouldRender: isMember },
    { label: "Goals", path: "/goals", glyph: AnimatedFlag, shouldRender: isMember },
    { label: "Reports", path: "/analytics", glyph: AnimatedAnalytics, shouldRender: isMember },
  ];
  const isInSection = (path: string) => pathname === `${base}${path}` || pathname.startsWith(`${base}${path}/`);
  const isElsewhere = isInSection("/settings") || sections.some(({ path }) => isInSection(path));

  return [
    {
      label: "Home",
      icon: <AnimatedIcon icon={AnimatedHome} isActive={!isElsewhere} />,
      href: `${base}/`,
      isActive: !isElsewhere,
      shouldRender: true,
    },
    ...sections.map(({ label, path, glyph, shouldRender }) => ({
      label,
      icon: glyph ? (
        <AnimatedIcon icon={glyph} isActive={isInSection(path)} />
      ) : (
        <PresentationOutline className="size-5" />
      ),
      href: `${base}${path}`,
      isActive: isInSection(path),
      shouldRender,
    })),
    {
      label: "Time",
      icon: <AnimatedIcon icon={AnimatedTimer} />,
      href: `${TIME_TRACKING_URL}/sso?next=${isAdmin ? "/guide" : "/start"}`,
      isExternal: true,
      shouldRender: !!TIME_TRACKING_URL && isMember,
    },
  ];
};
