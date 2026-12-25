/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ComponentType } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  AddOutline,
  HomeFilled,
  HomeOutline,
  InboxFilled,
  InboxOutline,
  MoreHorizontalOutline,
  TickCircleFilled,
  TickCircleOutline,
} from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { cn } from "@plane/utils";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
import { useUserPermissions } from "@/hooks/store/user";
import { useChatCount } from "../chat/use-chat";

type TabProps = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  activeIcon?: ComponentType<{ className?: string }>;
  isActive: boolean;
  count?: number;
};

const TAB = "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-caption-sm-medium outline-none";

function Tab({ href, label, icon, activeIcon, isActive, count = 0 }: TabProps) {
  const TabIcon = isActive ? (activeIcon ?? icon) : icon;
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={count ? `${label}, ${count} unread` : label}
      className={cn(TAB, isActive ? "text-accent-primary" : "text-tertiary")}
    >
      <span className="relative">
        <TabIcon className="size-6" />
        {count > 0 && (
          <span className="absolute -top-1 left-3.5 min-w-4 rounded-full bg-danger-primary px-1 text-center text-[10px] leading-4 font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      {label}
    </Link>
  );
}

/** The bar at the bottom of the app on a phone. */
export const PhoneTabBar = observer(function PhoneTabBar() {
  const { workspaceSlug } = useParams();
  const pathname = usePathname().replace(/\/$/, "");
  const { unreadNotificationsCount } = useWorkspaceNotifications();
  const { toggleCreateIssueModal, toggleCreateProjectModal } = useCommandPalette();
  const { peekIssue } = useIssueDetail();
  const chatCount = useChatCount(workspaceSlug?.toString());
  const { joinedProjectIds } = useProject();
  const { allowPermissions } = useUserPermissions();

  const base = `/${workspaceSlug}`;
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const isIn = (...paths: string[]) => paths.some((path) => pathname.startsWith(`${base}/${path}`));
  const isMyWork = isIn("my-work");
  const isInbox = isIn("notifications");
  const isMore = isIn(
    "more",
    "planner",
    "office",
    "teams",
    "docs",
    "whiteboards",
    "goals",
    "analytics",
    "settings",
    "stickies",
    "drafts"
  );

  // An open task takes the whole screen
  if (peekIssue) return null;

  return (
    <nav
      aria-label="Main"
      className="phone-tab-bar relative z-[24] flex shrink-0 border-t border-subtle bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-14 w-full">
        <Tab
          href={`${base}/`}
          label="Home"
          icon={HomeOutline}
          activeIcon={HomeFilled}
          isActive={!isMyWork && !isInbox && !isMore}
          count={chatCount}
        />
        {isMember && (
          <>
            <Tab
              href={`${base}/my-work`}
              label="My Work"
              icon={TickCircleOutline}
              activeIcon={TickCircleFilled}
              isActive={isMyWork}
            />
            <button
              type="button"
              aria-label={joinedProjectIds.length ? "New task" : "New space"}
              onClick={() => (joinedProjectIds.length ? toggleCreateIssueModal(true) : toggleCreateProjectModal(true))}
              className={TAB}
            >
              <span className="grid size-11 place-items-center rounded-full bg-accent-primary text-on-color shadow-raised-200">
                <AddOutline className="size-6" />
              </span>
            </button>
          </>
        )}
        <Tab
          href={`${base}/notifications`}
          label="Inbox"
          icon={InboxOutline}
          activeIcon={InboxFilled}
          isActive={isInbox}
          count={
            unreadNotificationsCount.total_unread_notifications_count +
            unreadNotificationsCount.mention_unread_notifications_count
          }
        />
        <Tab href={`${base}/more`} label="More" icon={MoreHorizontalOutline} isActive={isMore} />
      </div>
    </nav>
  );
});
