/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { isEmpty } from "lodash-es";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  AddOutline,
  AddWorkItemOutline,
  AssigneeOutline,
  ChevronDownOutline,
  DraftsOutline,
  EditOutline,
  InboxOutline,
  SearchOutline,
  StickyNoteOutline,
  TickCircleOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { ScrollArea } from "@makeplane/propel/components/scroll-area";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
// components
import { AppSidebarToggleButton } from "@/components/sidebar/sidebar-toggle-button";
import { SidebarFavoritesMenu } from "@/components/workspace/sidebar/favorites/favorites-menu";
// hooks
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useFavorite } from "@/hooks/store/use-favorite";
import { usePowerK } from "@/hooks/store/use-power-k";
import { useProject } from "@/hooks/store/use-project";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import useLocalStorage from "@/hooks/use-local-storage";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { ChatTree } from "./chat-tree";
import { SidebarRow } from "./row";
import { SpacesTree } from "./spaces-tree";

function Count({ value }: { value: number }): ReactNode {
  if (!value) return null;
  return (
    <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-accent-primary px-1.5 text-[10px] leading-4 font-semibold text-on-color">
      {value > 99 ? "99+" : value}
    </span>
  );
}

/** The sidebar next to the rail: inbox, my tasks, favorites, and the spaces. */
export const HomeSidebar = observer(function HomeSidebar() {
  const { workspaceSlug: slug } = useParams();
  const pathname = usePathname();
  const workspaceSlug = slug?.toString() ?? "";
  // store hooks
  const { toggleCreateIssueModal, toggleCreateProjectModal } = useCommandPalette();
  const { togglePowerKModal } = usePowerK();
  const { joinedProjectIds } = useProject();
  const { groupedFavorites } = useFavorite();
  const { data: user } = useUser();
  const { allowPermissions } = useUserPermissions();
  const { unreadNotificationsCount } = useWorkspaceNotifications();
  const { storedValue, setValue } = useLocalStorage<boolean>("plivix_my_tasks_open", true);
  // derived values
  const isMyTasksOpen = storedValue ?? true;
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const profile = `/${workspaceSlug}/profile/${user?.id}`;
  const unread =
    unreadNotificationsCount.total_unread_notifications_count +
    unreadNotificationsCount.mention_unread_notifications_count;

  return (
    <div className="relative flex h-full w-full animate-fade-in flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between gap-1 pr-2 pl-4">
        <span className="text-body-md-semibold text-primary">Home</span>
        <div className="flex items-center gap-1">
          <AppSidebarToggleButton />
          <IconButton
            variant="ghost"
            size="sm"
            icon={<Icon icon={SearchOutline} />}
            aria-label="Search"
            onClick={() => togglePowerKModal(true)}
          />
          {isMember && (
            <Menu>
              <MenuTrigger
                render={
                  <IconButton variant="primary" size="sm" icon={<Icon icon={AddOutline} />} aria-label="Create" />
                }
              />
              <MenuContent side="bottom" align="start">
                {joinedProjectIds.length > 0 && (
                  <MenuItem
                    icon={<Icon icon={AddWorkItemOutline} />}
                    label="Task"
                    onClick={() => toggleCreateIssueModal(true)}
                  />
                )}
                <MenuItem
                  icon={<Icon icon={AddOutline} />}
                  label="Space"
                  onClick={() => toggleCreateProjectModal(true)}
                />
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <ScrollArea orientation="vertical" visibility="auto" size="sm">
          <div className="flex min-h-full w-full flex-col gap-3 overflow-x-hidden px-2 pb-4">
            <div className="flex flex-col gap-0.5">
              <div className="relative">
                <SidebarRow
                  href={`/${workspaceSlug}/notifications`}
                  icon={<InboxOutline className="size-4" />}
                  label="Inbox"
                  isActive={pathname.includes("/notifications")}
                />
                <Count value={unread} />
              </div>
              {isMember && (
                <>
                  <SidebarRow
                    href={`${profile}/assigned`}
                    icon={<TickCircleOutline className="size-4" />}
                    label="My tasks"
                    isOpen={isMyTasksOpen}
                    onToggle={() => setValue(!isMyTasksOpen)}
                    isActive={!isMyTasksOpen && pathname.startsWith(profile)}
                  />
                  {isMyTasksOpen && (
                    <>
                      <SidebarRow
                        level={1}
                        href={`${profile}/assigned`}
                        icon={<AssigneeOutline className="size-4" />}
                        label="Assigned to me"
                        isActive={pathname.startsWith(`${profile}/assigned`)}
                      />
                      <SidebarRow
                        level={1}
                        href={`${profile}/created`}
                        icon={<EditOutline className="size-4" />}
                        label="Created by me"
                        isActive={pathname.startsWith(`${profile}/created`)}
                      />
                      <SidebarRow
                        level={1}
                        href={`/${workspaceSlug}/drafts`}
                        icon={<DraftsOutline className="size-4" />}
                        label="Drafts"
                        isActive={pathname.includes("/drafts")}
                      />
                    </>
                  )}
                </>
              )}
              <SidebarRow
                href={`/${workspaceSlug}/stickies`}
                icon={<StickyNoteOutline className="size-4" />}
                label="Notepad"
                isActive={pathname.includes("/stickies")}
              />
            </div>
            {isMember && !isEmpty(groupedFavorites) && <SidebarFavoritesMenu />}
            <SpacesTree />
            <ChatTree />
          </div>
        </ScrollArea>
      </div>
      {isAdmin && (
        <Link
          href={`/${workspaceSlug}/settings/members`}
          className="flex h-10 shrink-0 items-center gap-2 border-t border-subtle px-4 text-body-xs-medium text-secondary hover:bg-layer-transparent-hover"
        >
          <UserPlusOutline className="size-4" />
          Invite people
          <ChevronDownOutline className="ml-auto size-3.5 -rotate-90 text-placeholder" />
        </Link>
      )}
    </div>
  );
});
