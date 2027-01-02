/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarOutline,
  CheckDoneOutline,
  ClockOutline,
  EditOutline,
  FlagOutline,
  ListOutline,
  MailOutline,
  OverdueOutline,
  TickCircleOutline,
} from "@makeplane/propel/icons";
import { ENotificationTab } from "@plane/constants";
import { cn } from "@plane/utils";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useUser } from "@/hooks/store/user";
import { HomeCardEmpty } from "../home/card";
import { TaskRow } from "../home/my-work-card";
import { groupTasks, TASK_GROUPS } from "../home/task-groups";
import type { TTaskGroup } from "../home/task-groups";
import { StreakChip } from "../motion/streak-chip";
import { CountUp } from "../motion/use-count-up";
import { SectionPage } from "../section-page";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { SidebarRow } from "../sidebar/row";
import { useHierarchy } from "../use-hierarchy";
import { useMyTasks } from "../use-my-tasks";
import { AppTile } from "./app-tile";
import { usePhoneSheet } from "./phone-state";
import { PhonePage } from "./phone-page";

const ICON = "size-4.5";
const TILES: Record<TTaskGroup, { name: string; color: string; icon: ReactNode; empty: string }> = {
  today: {
    name: "Today",
    color: "#5b4bd1",
    icon: <CalendarOutline className={ICON} />,
    empty: "Nothing is due today.",
  },
  overdue: { name: "Overdue", color: "#e03e4c", icon: <OverdueOutline className={ICON} />, empty: "Nothing is late." },
  priorities: {
    name: "My Priorities",
    color: "#f76707",
    icon: <FlagOutline className={ICON} />,
    empty: "Your urgent and high tasks will show here.",
  },
  upcoming: {
    name: "Upcoming",
    color: "#f0b400",
    icon: <ClockOutline className={ICON} />,
    empty: "No task has a later date.",
  },
  all: {
    name: "My Tasks",
    color: "#1c7ed6",
    icon: <TickCircleOutline className={ICON} />,
    empty: "The tasks that you get will show here.",
  },
  done: {
    name: "Done",
    color: "#0ca678",
    icon: <CheckDoneOutline className={ICON} />,
    empty: "The tasks you finish will show here.",
  },
};

type TileProps = {
  href: string;
  name: string;
  color: string;
  icon: ReactNode;
  count?: number;
  isLate?: boolean;
  onClick?: () => void;
};

const Tile = ({ href, name, color, icon, count, isLate, onClick }: TileProps) => (
  <Link
    href={href}
    onClick={onClick}
    className={cn(
      "flex h-20 flex-col justify-between rounded-2xl border border-subtle p-3 pb-2 text-[16px] leading-6 text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:opacity-80",
      isLate && "text-danger-primary"
    )}
    style={{
      background: `linear-gradient(100deg, color-mix(in oklab, ${color} 13%, var(--bg-layer-1)), var(--bg-layer-1) 75%)`,
    }}
  >
    <span className="flex items-start justify-between">
      <AppTile color={color} size={28}>
        {icon}
      </AppTile>
      <span className="text-[19px] leading-7 tabular-nums">{count !== undefined && <CountUp value={count} />}</span>
    </span>
    {name}
  </Link>
);

/** My Tasks on a phone: a tile for each group of tasks, and the lists that they are in. */
export const PhoneMyTasks = observer(function PhoneMyTasks({ workspaceSlug }: { workspaceSlug: string }) {
  const show = useSearchParams().get("show");
  const { data: me } = useUser();
  const { tasks, error, isDone, openTask } = useMyTasks(workspaceSlug);
  const { lists } = useHierarchy(workspaceSlug);
  const { unreadNotificationsCount, showInbox } = useWorkspaceNotifications();
  const { openSheet } = usePhoneSheet();
  const groups = groupTasks(tasks, isDone);
  const chosen = TASK_GROUPS.find((group) => group === show);
  const failed = error && (
    <p className="px-4 pt-4 text-body-sm-regular text-danger-primary">Your tasks could not be loaded.</p>
  );

  if (chosen)
    return (
      <SectionPage icon={null} title={TILES[chosen].name}>
        <IssuePeekOverview />
        {failed}
        <div className="h-full px-2 pt-2">
          {tasks && !groups[chosen].length && (
            <HomeCardEmpty art={chosen === "today" || chosen === "overdue" ? "rest" : "tasks"}>
              {TILES[chosen].empty}
            </HomeCardEmpty>
          )}
          {groups[chosen].slice(0, 300).map((task) => (
            <TaskRow key={task.id} task={task} openTask={openTask} />
          ))}
        </div>
      </SectionPage>
    );

  // The lists with the most tasks for this person come first
  const myLists = orderBy(
    lists.map((list) => ({
      list,
      count: groups.all.filter(({ module_ids }) => module_ids?.includes(list.id)).length,
    })),
    ["count", "list.name"],
    ["desc", "asc"]
  );

  return (
    <PhonePage title="My Tasks">
      <IssuePeekOverview />
      {failed}
      <div className="px-4 pt-4 empty:hidden">
        <StreakChip />
      </div>
      <div className="grid grid-cols-2 gap-3 p-4">
        {TASK_GROUPS.map((group) => (
          <Tile
            key={group}
            href={`/${workspaceSlug}/my-work?show=${group}`}
            name={TILES[group].name}
            color={TILES[group].color}
            icon={TILES[group].icon}
            count={tasks ? groups[group].length : undefined}
            isLate={group === "overdue" && groups.overdue.length > 0}
          />
        ))}
        <Tile
          href={`/${workspaceSlug}/notifications`}
          name="Mentions"
          color="#2f9e44"
          icon={<MailOutline className={ICON} />}
          count={unreadNotificationsCount.mention_unread_notifications_count}
          onClick={() => showInbox(ENotificationTab.MENTIONS)}
        />
        <Tile
          href={`/${workspaceSlug}/profile/${me?.id}/created`}
          name="Created by me"
          color="#ae3ec9"
          icon={<EditOutline className={ICON} />}
        />
      </div>
      <div className="border-t border-subtle px-2 py-3">
        <SidebarGroup
          id="phone_my_lists"
          title="My Lists"
          action={{ label: "Create a list", onClick: () => openSheet("create") }}
        >
          {myLists.map(({ list, count }) => (
            <SidebarRow
              key={list.id}
              href={`/${workspaceSlug}/projects/${list.project_id}/modules/${list.id}`}
              icon={<ListOutline className="size-4.5" />}
              label={list.name}
              note={String(count)}
            />
          ))}
          {tasks && !myLists.length && (
            <p className="px-2.5 py-2 text-body-sm-regular text-tertiary">Your lists show here.</p>
          )}
        </SidebarGroup>
      </div>
    </PhonePage>
  );
});
