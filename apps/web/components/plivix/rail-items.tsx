/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useParams } from "next/navigation";
import { PresentationOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import {
  AnimatedAnalytics,
  AnimatedBuilding,
  AnimatedCalendar,
  AnimatedChat,
  AnimatedFile,
  AnimatedFlag,
  AnimatedHome,
  AnimatedIcon,
  AnimatedPeople,
  AnimatedSpaces,
  AnimatedTimer,
} from "@plivix/icons/animated";
import type { AppSidebarItemData } from "@/components/sidebar/sidebar-item";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useUserPermissions } from "@/hooks/store/user";
import { countOf, useChannels, useThreads } from "./chat/use-chat";
import { chooseInRail, useSection } from "./rail-choice";
import { SECTIONS } from "./sections";
import type { TSection } from "./sections";
import { TIME_TRACKING_URL } from "./time/monitor";

export type TRailItem = AppSidebarItemData & {
  label: string;
  shouldRender: boolean;
  /** The colour of its tile in "More" */
  color: string;
  /** Only shows in "More" */
  isExtra?: boolean;
};

/** The items of the narrow bar on the left. Use it in a component wrapped in `observer`. */
export const useRailItems = (): TRailItem[] => {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { allowPermissions } = useUserPermissions();
  const { unreadNotificationsCount } = useWorkspaceNotifications();
  const channels = (useChannels(workspaceSlug).channels ?? []).filter(
    ({ is_member, is_muted }) => is_member && !is_muted
  );
  const { threads } = useThreads(workspaceSlug);
  const current = useSection(workspaceSlug);
  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);

  const sections: (Pick<TRailItem, "label" | "color" | "isExtra" | "badge" | "hasDot"> & {
    section: TSection;
    glyph?: typeof AnimatedFlag;
    isOpen?: boolean;
  })[] = [
    { label: "Spaces", section: "spaces", glyph: AnimatedSpaces, color: "#5b7cfa", isOpen: true },
    {
      label: "Chat",
      section: "chat",
      glyph: AnimatedChat,
      color: "#0ea5a4",
      isOpen: true,
      badge: channels.reduce((total, channel) => total + countOf(channel), 0),
      hasDot: channels.some(({ unread }) => unread > 0) || !!threads?.some(({ is_unread }) => is_unread),
    },
    { label: "Planner", section: "planner", glyph: AnimatedCalendar, color: "#e8590c" },
    { label: "Office", section: "office", glyph: AnimatedBuilding, color: "#2f9e44" },
    { label: "Teams", section: "teams", glyph: AnimatedPeople, color: "#c2255c" },
    { label: "Docs", section: "docs", glyph: AnimatedFile, color: "#1c7ed6", isOpen: true },
    { label: "Goals", section: "goals", glyph: AnimatedFlag, color: "#d6336c" },
    { label: "Reports", section: "reports", glyph: AnimatedAnalytics, color: "#7048e8" },
    { label: "Whiteboards", section: "whiteboards", color: "#b8860b", isExtra: true },
  ];

  return [
    {
      label: "Home",
      icon: <AnimatedIcon icon={AnimatedHome} isActive={current === "home"} />,
      href: `${base}/`,
      isActive: current === "home",
      onClick: () => chooseInRail("home"),
      badge:
        unreadNotificationsCount.total_unread_notifications_count +
        unreadNotificationsCount.mention_unread_notifications_count,
      shouldRender: true,
      color: "#495057",
    },
    ...sections.map(({ section, glyph, isOpen, label, color, isExtra, badge, hasDot }) => ({
      label,
      color,
      isExtra,
      badge,
      hasDot,
      icon: glyph ? (
        <AnimatedIcon icon={glyph} isActive={current === section} />
      ) : (
        <PresentationOutline className="size-5" />
      ),
      href: `${base}${SECTIONS[section]}`,
      isActive: current === section,
      onClick: () => {
        if (section === "spaces" || section === "chat") chooseInRail(section);
      },
      shouldRender: isOpen || isMember,
    })),
    {
      label: "Time",
      icon: <AnimatedIcon icon={AnimatedTimer} />,
      href: `${TIME_TRACKING_URL}/sso?next=${isAdmin ? "/guide" : "/start"}`,
      isExternal: true,
      shouldRender: !!TIME_TRACKING_URL && isMember,
      color: "#087f5b",
    },
  ];
};
