/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

"use client";
import { observer } from "mobx-react";
import { useParams, usePathname } from "next/navigation";
import { UserPlusOutline } from "@makeplane/propel/icons";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@makeplane/propel/components/context-menu";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { AnimatedIcon, AnimatedSettings } from "@plivix/icons/animated";
// components
import { RailNav } from "@/components/plivix/rail-nav";
import { AppSidebarItem } from "@/components/sidebar/sidebar-item";
// hooks
import { useUserPermissions } from "@/hooks/store/user";
import { useAppRailPreferences } from "@/hooks/use-navigation-preferences";
import { useAppRailVisibility } from "@/lib/app-rail/context";

export const AppRailRoot = observer(() => {
  // router
  const { workspaceSlug, projectId } = useParams();
  const pathname = usePathname();
  // preferences
  const { preferences, updateDisplayMode } = useAppRailPreferences();
  const { allowPermissions } = useUserPermissions();
  const { isCollapsed, toggleAppRail } = useAppRailVisibility();
  // derived values
  const isWorkspaceSettingsPath = pathname.includes(`/${workspaceSlug}/settings`) && !projectId;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isInvitePath = pathname.includes(`/${workspaceSlug}/settings/members`);
  const showLabel = preferences.displayMode === "icon_with_label";
  const railWidth = showLabel ? "4.25rem" : "3rem";

  return (
    <div
      className="plivix-chrome z-[26] h-full flex-shrink-0 bg-canvas transition-all duration-300 ease-in-out"
      style={{
        width: railWidth,
        display: "block",
      }}
    >
      <ContextMenu>
        <ContextMenuTrigger render={<div className="h-full" />}>
          <div className="flex h-full flex-col gap-2 px-1 py-2">
            <RailNav showLabel={showLabel} />
            <div className="mx-3 border-t border-strong" />
            {isAdmin && (
              <AppSidebarItem
                item={{
                  label: "Invite",
                  icon: <UserPlusOutline className="size-5" />,
                  href: `/${workspaceSlug}/settings/members`,
                  isActive: isInvitePath,
                  showLabel,
                }}
              />
            )}
            <AppSidebarItem
              item={{
                label: "Settings",
                icon: <AnimatedIcon icon={AnimatedSettings} isActive={isWorkspaceSettingsPath && !isInvitePath} />,
                href: `/${workspaceSlug}/settings`,
                isActive: isWorkspaceSettingsPath && !isInvitePath,
                showLabel,
              }}
            />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem
            onClick={() => updateDisplayMode("icon_only")}
            label="Icon only"
            selected={preferences.displayMode === "icon_only"}
          />
          <ContextMenuItem
            onClick={() => updateDisplayMode("icon_with_label")}
            label="Icon with name"
            selected={preferences.displayMode === "icon_with_label"}
          />
          <ContextMenuSeparator />
          <ContextMenuItem onClick={toggleAppRail} label={isCollapsed ? "Dock App Rail" : "Undock App Rail"} />
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
});
