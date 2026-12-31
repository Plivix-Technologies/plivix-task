/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// components
import { observer } from "mobx-react";
import { useParams, usePathname } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";
import { TopNavPowerK } from "@/components/navigation";
import { HelpMenuRoot } from "@/components/workspace/sidebar/help-section/root";
import { UserMenuRoot } from "@/components/workspace/sidebar/user-menu-root";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";
import { useAppRailPreferences } from "@/hooks/use-navigation-preferences";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { IconButton } from "@makeplane/propel/elements/icon-button";
import { AnimatedBell, AnimatedIcon } from "@plivix/icons/animated";
import { useChatCount } from "@/components/plivix/chat/use-chat";
import { RefreshButton } from "@/components/plivix/live/refresh-button";
import { useAppBadge } from "@/components/plivix/use-app-badge";
import useSWR from "swr";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";

export const TopNavigationRoot = observer(function TopNavigationRoot() {
  const { t } = useTranslation();
  // router
  const { workspaceSlug } = useParams();
  const pathname = usePathname();

  // store hooks
  const { unreadNotificationsCount, getUnreadNotificationsCount } = useWorkspaceNotifications();
  const { preferences } = useAppRailPreferences();

  const showLabel = preferences.displayMode === "icon_with_label";

  // Fetch notification count
  useSWR(
    workspaceSlug ? "WORKSPACE_UNREAD_NOTIFICATION_COUNT" : null,
    workspaceSlug ? () => getUnreadNotificationsCount(workspaceSlug.toString()) : null
  );

  // Calculate notification count
  const isMentionsEnabled = unreadNotificationsCount.mention_unread_notifications_count > 0;
  const totalNotifications = isMentionsEnabled
    ? unreadNotificationsCount.mention_unread_notifications_count
    : unreadNotificationsCount.total_unread_notifications_count;

  useAppBadge(totalNotifications + useChatCount(workspaceSlug?.toString()));

  return (
    <div
      className={cn(
        "plivix-chrome desktop-header z-27 flex min-h-10 w-full items-center gap-2 bg-canvas px-3.5 transition-all duration-300 md:gap-0",
        {
          "px-2": !showLabel,
        }
      )}
    >
      <div className="flex shrink-0 items-center gap-1.5 md:flex-1">
        {/* Workspace Menu */}
        <div className="shrink-0">
          <WorkspaceMenuRoot variant="top-navigation" />
        </div>
      </div>
      {/* Power K Search */}
      <div className="desktop-header-actions min-w-0 flex-1 md:flex-none">
        <TopNavPowerK />
      </div>
      {/* Additional Actions */}
      <div className="desktop-header-actions flex shrink-0 items-center justify-end gap-1 md:flex-1">
        <RefreshButton />
        <Tooltip label={t("sidebar.inbox")} side="bottom">
          <IconButton
            variant="ghost"
            size="md"
            aria-label={
              totalNotifications > 0 ? `${t("sidebar.inbox")}, ${totalNotifications} unread` : t("sidebar.inbox")
            }
            aria-current={pathname?.includes("/notifications/") ? "page" : undefined}
            render={
              <Link
                href={`/${workspaceSlug?.toString()}/notifications/`}
                className={
                  pathname?.includes("/notifications/") ? "bg-layer-transparent-selected !text-icon-primary" : undefined
                }
              />
            }
          >
            <span className="relative flex">
              <AnimatedIcon icon={AnimatedBell} size={18} />
              {totalNotifications > 0 && (
                <span className="absolute -top-1.5 left-2.5 min-w-3.5 rounded-full bg-danger-primary px-0.5 text-center text-[9px] leading-3.5 font-semibold text-white">
                  {totalNotifications > 9 ? "9+" : totalNotifications}
                </span>
              )}
            </span>
          </IconButton>
        </Tooltip>
        <HelpMenuRoot />
        <UserMenuRoot />
      </div>
    </div>
  );
});
