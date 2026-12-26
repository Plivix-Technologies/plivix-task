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
import { SECTIONS, sectionOf } from "./sections";
import type { TSection } from "./sections";
import { TIME_TRACKING_URL } from "./time/monitor";

/** The items of the narrow bar on the left. Use it in a component wrapped in `observer`. */
export const useRailItems = (): (AppSidebarItemData & { shouldRender: boolean })[] => {
  const { workspaceSlug } = useParams();
  const pathname = usePathname();
  const { allowPermissions } = useUserPermissions();
  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);

  const current = sectionOf(pathname, workspaceSlug?.toString() ?? "");
  const sections: {
    label: string;
    section: TSection;
    glyph: typeof AnimatedFlag | undefined;
    shouldRender: boolean;
  }[] = [
    { label: "Planner", section: "planner", glyph: AnimatedCalendar, shouldRender: isMember },
    { label: "Office", section: "office", glyph: AnimatedBuilding, shouldRender: isMember },
    { label: "Teams", section: "teams", glyph: AnimatedPeople, shouldRender: isMember },
    { label: "Docs", section: "docs", glyph: AnimatedFile, shouldRender: true },
    { label: "Whiteboards", section: "whiteboards", glyph: undefined, shouldRender: isMember },
    { label: "Goals", section: "goals", glyph: AnimatedFlag, shouldRender: isMember },
    { label: "Reports", section: "reports", glyph: AnimatedAnalytics, shouldRender: isMember },
  ];

  return [
    {
      label: "Home",
      icon: <AnimatedIcon icon={AnimatedHome} isActive={current === "home"} />,
      href: `${base}/`,
      isActive: current === "home",
      shouldRender: true,
    },
    ...sections.map(({ label, section, glyph, shouldRender }) => ({
      label,
      icon: glyph ? (
        <AnimatedIcon icon={glyph} isActive={current === section} />
      ) : (
        <PresentationOutline className="size-5" />
      ),
      href: `${base}${SECTIONS[section]}`,
      isActive: current === section,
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
