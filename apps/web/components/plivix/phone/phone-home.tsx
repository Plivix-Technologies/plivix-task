/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { isEmpty } from "lodash-es";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AssigneeOutline,
  ActivityOutline,
  DraftsOutline,
  PreferencesOutline,
  ReplyOutline,
} from "@makeplane/propel/icons";
import { Switch } from "@makeplane/propel/components/switch";
import { BookmarkGlyph } from "@plivix/icons/glyphs";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { SidebarFavoritesMenu } from "@/components/workspace/sidebar/favorites/favorites-menu";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useFavorite } from "@/hooks/store/use-favorite";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useThreads } from "../chat/use-chat";
import { HomeStage, partOfDay } from "../motion/home-stage";
import { Recents } from "../home/recents-card";
import { ChatTree } from "../sidebar/chat-tree";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { SpacesTree } from "../sidebar/spaces-tree";
import { useMyTasks } from "../use-my-tasks";
import { BottomSheet } from "./bottom-sheet";
import { PhonePage } from "./phone-page";
import { HOME_SECTIONS, useHomeSections } from "./use-home-sections";

type CardProps = { href: string; icon: ReactNode; name: string; about: string; isNew?: boolean };

const Card = ({ href, icon, name, about, isNew }: CardProps) => (
  <Link
    href={href}
    className="flex min-w-25 shrink-0 snap-start flex-col rounded-2xl bg-layer-1 p-3 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:bg-layer-1-active"
  >
    <span className="mb-1.5 grid size-7 place-items-center rounded-lg bg-layer-3 text-secondary">{icon}</span>
    <span className="truncate text-[15px] leading-5 text-primary">{name}</span>
    <span className={isNew ? "text-[14px] leading-5 text-accent-primary" : "text-[14px] leading-5 text-tertiary"}>
      {about}
    </span>
  </Link>
);

const PhoneStage = observer(function PhoneStage() {
  const { data: me } = useUser();
  const part = partOfDay(new Date().getHours());
  return (
    <HomeStage part={part} title={<h2 className="text-h5-semibold">{`Good ${part}, ${me?.first_name ?? ""}`}</h2>} />
  );
});

/** Home on a phone: what is new, what was open last, the spaces and the conversations. */
export const PhoneHome = observer(function PhoneHome() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { threads } = useThreads(workspaceSlug);
  const { unreadNotificationsCount } = useWorkspaceNotifications();
  const { toggleCreateProjectModal } = useCommandPalette();
  const { groupedFavorites } = useFavorite();
  const { tasks, isDone, openTask } = useMyTasks(workspaceSlug);
  const { allowPermissions } = useUserPermissions();
  const { isShown, setIsShown } = useHomeSections();
  const [isCustomizing, setIsCustomizing] = useState(false);
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const base = `/${workspaceSlug}`;
  const assigned = tasks?.filter((task) => !isDone(task)).length ?? 0;
  const replies = threads?.filter(({ is_unread }) => is_unread).length ?? 0;
  const unread =
    unreadNotificationsCount.total_unread_notifications_count +
    unreadNotificationsCount.mention_unread_notifications_count;

  return (
    <PhonePage
      title="Home"
      heading={<WorkspaceMenuRoot variant="top-navigation" />}
      tool={
        <button
          type="button"
          aria-label="Customize Home"
          aria-haspopup="dialog"
          onClick={() => setIsCustomizing(true)}
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-layer-1 text-secondary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:bg-layer-1-active"
        >
          <PreferencesOutline className="size-5" />
        </button>
      }
    >
      <IssuePeekOverview />
      <BottomSheet isOpen={isCustomizing} onClose={() => setIsCustomizing(false)} title="Customize Home">
        <div className="divide-y divide-subtle rounded-xl border border-subtle bg-surface-1">
          {HOME_SECTIONS.map(({ id, label }) => (
            <div key={id} className="flex h-13 items-center justify-between px-4 text-body-md-medium text-primary">
              {label}
              <Switch
                size="sm"
                checked={isShown(id)}
                onCheckedChange={(isOn) => setIsShown(id, isOn)}
                aria-label={label}
              />
            </div>
          ))}
        </div>
      </BottomSheet>
      <PhoneStage />
      {isShown("cards") && (
        <div className="no-scrollbar flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-4 pb-4">
          <Card
            href={`${base}/chat/replies`}
            icon={<ReplyOutline className="size-4.5" />}
            name="Replies"
            about={`${replies} new`}
            isNew={replies > 0}
          />
          {isMember && (
            <Card
              href={`${base}/my-work?show=all`}
              icon={<AssigneeOutline className="size-4.5" />}
              name="Assigned"
              about={tasks ? `${assigned} ${assigned === 1 ? "task" : "tasks"}` : "-"}
            />
          )}
          <Card
            href={`${base}/notifications`}
            icon={<ActivityOutline className="size-4.5" />}
            name="Activity"
            about={unread ? `${unread} unread` : "-"}
            isNew={unread > 0}
          />
          {isMember && (
            <Card href={`${base}/drafts`} icon={<DraftsOutline className="size-4.5" />} name="Drafts" about="Tasks" />
          )}
          <Card
            href={`${base}/chat/saved`}
            icon={<BookmarkGlyph className="size-4.5" />}
            name="Saved"
            about="Messages"
          />
        </div>
      )}
      <div className="flex flex-col divide-y divide-subtle border-t border-subtle *:px-2 *:py-2">
        {isShown("recents") && (
          <SidebarGroup id="phone_recents" title="Recents">
            <Recents workspaceSlug={workspaceSlug} openTask={openTask} limit={5} />
          </SidebarGroup>
        )}
        {isShown("favorites") && isMember && !isEmpty(groupedFavorites) && (
          <div>
            <SidebarFavoritesMenu />
          </div>
        )}
        {isShown("spaces") && (
          <SidebarGroup
            id="phone_spaces"
            title="Spaces"
            action={isMember ? { label: "New space", onClick: () => toggleCreateProjectModal(true) } : undefined}
          >
            <SpacesTree hasTitle={false} />
          </SidebarGroup>
        )}
        {isShown("chats") && <ChatTree />}
      </div>
    </PhonePage>
  );
});
