/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import * as m from "motion/react-m";
import { useLocation, useNavigate } from "react-router";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { cn } from "@plane/utils";
import {
  AnimatedAdd,
  AnimatedBell,
  AnimatedCheckmark,
  AnimatedHome,
  AnimatedIcon,
  AnimatedMore,
} from "@plivix/icons/animated";
import type { AnimatedGlyph } from "@plivix/icons/animated";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
import { useUserPermissions } from "@/hooks/store/user";
import { useAppBadge } from "../use-app-badge";
import { useChatCount } from "../chat/use-chat";
import { MoreSheet } from "./more-sheet";

const TAB =
  "relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-inset";

type TabContentProps = { label: string; icon: AnimatedGlyph; isActive: boolean; count?: number };

function TabContent({ label, icon, isActive, count = 0 }: TabContentProps) {
  return (
    <>
      <span className="relative grid h-8 w-14 place-items-center">
        {isActive && (
          <m.span
            layoutId="phone-tab"
            aria-hidden="true"
            className="absolute inset-0 bg-accent-subtle"
            style={{ borderRadius: 16 }}
          />
        )}
        <AnimatedIcon icon={icon} size={24} isActive={isActive} className="relative" />
        {count > 0 && (
          <span className="absolute top-0 left-8 min-w-4 rounded-full bg-danger-primary px-1 text-center text-[10px] leading-4 font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="text-[11px] leading-4 font-medium">{label}</span>
    </>
  );
}

function Tab({ href, ...content }: TabContentProps & { href: string }) {
  const { label, isActive, count } = content;
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={count ? `${label}, ${count} unread` : label}
      className={cn(TAB, isActive ? "text-accent-primary" : "text-tertiary")}
    >
      <TabContent {...content} />
    </Link>
  );
}

/** The bar at the bottom of the app on a phone. */
export const PhoneTabBar = observer(function PhoneTabBar() {
  const { workspaceSlug } = useParams();
  const pathname = usePathname().replace(/\/$/, "");
  const location = useLocation();
  const navigate = useNavigate();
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
  const isMoreOpen = (location.state as { isMoreOpen?: boolean } | null)?.isMoreOpen === true;
  const isMorePage = isIn(
    "chat",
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

  const isMore = isMoreOpen || isMorePage;
  // The sheet is a step in the history of the browser, so Back closes it
  const openMore = () => void navigate(location, { state: { isMoreOpen: true } });
  const closeMore = () => void navigate(-1);

  const unreadCount =
    unreadNotificationsCount.total_unread_notifications_count +
    unreadNotificationsCount.mention_unread_notifications_count;
  useAppBadge(unreadCount + chatCount);

  // An open task takes the whole screen
  if (peekIssue) return null;

  return (
    <nav
      aria-label="Main"
      className="phone-tab-bar relative z-[24] flex shrink-0 border-t border-subtle bg-surface-1 pb-[env(safe-area-inset-bottom)]"
    >
      <MoreSheet isOpen={isMoreOpen} onClose={closeMore} />
      <div className="flex h-14 w-full">
        <Tab
          href={`${base}/`}
          label="Home"
          icon={AnimatedHome}
          isActive={!isMyWork && !isInbox && !isMore}
          count={chatCount}
        />
        {isMember && (
          <>
            <Tab href={`${base}/my-work`} label="My Work" icon={AnimatedCheckmark} isActive={isMyWork && !isMoreOpen} />
            <button
              type="button"
              aria-label={joinedProjectIds.length ? "New task" : "New space"}
              onClick={() => (joinedProjectIds.length ? toggleCreateIssueModal(true) : toggleCreateProjectModal(true))}
              className={TAB}
            >
              <span className="grid size-11 place-items-center rounded-full bg-accent-primary text-on-color shadow-raised-200">
                <AnimatedIcon icon={AnimatedAdd} size={24} />
              </span>
            </button>
          </>
        )}
        <Tab
          href={`${base}/notifications`}
          label="Inbox"
          icon={AnimatedBell}
          isActive={isInbox && !isMoreOpen}
          count={unreadCount}
        />
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={isMoreOpen}
          onClick={openMore}
          className={cn(TAB, isMore ? "text-accent-primary" : "text-tertiary")}
        >
          <TabContent label="More" icon={AnimatedMore} isActive={isMore} />
        </button>
      </div>
    </nav>
  );
});
