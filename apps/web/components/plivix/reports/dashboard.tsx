/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { addDays, addWeeks, format, startOfDay, startOfWeek } from "date-fns";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import useSWR from "swr";
import type { TIssue, TStateGroups } from "@plane/types";
import { cn, getDate } from "@plane/utils";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { useAnalytics } from "@/hooks/store/use-analytics";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useMember } from "@/hooks/store/use-member";
import { useProject } from "@/hooks/store/use-project";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useUserProfile } from "@/hooks/store/user";
import { WorkspaceService } from "@/services/workspace.service";
import { HomeCard, HomeCardEmpty } from "../home/card";
import { TaskRow } from "../home/my-work-card";
import { CountUp } from "../motion/use-count-up";

const workspaceService = new WorkspaceService();
const PAGE = 1000;
const MAX_PAGES = 5;
const WEEKS = 8;
const ROWS = 8;

const STATUS_NAMES: [group: TStateGroups, name: string][] = [
  ["backlog", "Backlog"],
  ["unstarted", "To do"],
  ["started", "In progress"],
  ["completed", "Done"],
  ["cancelled", "Cancelled"],
];
const PRIORITY_NAMES: [priority: string, name: string][] = [
  ["urgent", "Urgent"],
  ["high", "High"],
  ["medium", "Normal"],
  ["low", "Low"],
  ["none", "No priority"],
];

const fetchTasks = async (workspaceSlug: string) => {
  const tasks: TIssue[] = [];
  let hasMore = true;
  for (let page = 0; hasMore && page < MAX_PAGES; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each page tells if there is another
    const response = await workspaceService.getViewIssues(workspaceSlug, {
      per_page: PAGE,
      cursor: `${PAGE}:${page}:0`,
      sub_issue: true,
    });
    tasks.push(...(response.results as TIssue[]));
    hasMore = response.next_page_results;
  }
  return { tasks, hasMore };
};

type TBar = { key: string; name: string; count: number };

const countBy = (items: TIssue[], keysOf: (task: TIssue) => (string | null | undefined)[]) => {
  const counts = new Map<string, number>();
  for (const task of items) for (const key of keysOf(task)) if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
};

/** One color for all bars: their length says how many, and their name says what. */
function Bars({ bars, empty }: { bars: TBar[]; empty: string }) {
  const max = Math.max(...bars.map(({ count }) => count), 0);
  if (!max) return <HomeCardEmpty art="chart">{empty}</HomeCardEmpty>;
  return (
    <ul className="flex flex-col gap-1 px-2 pt-1">
      {bars.map(({ key, name, count }) => (
        <li
          key={key}
          title={`${name}: ${count}`}
          className="flex h-7 items-center gap-3 rounded-sm text-body-xs-regular hover:bg-layer-transparent-hover"
        >
          <span className="w-28 shrink-0 truncate text-secondary">{name}</span>
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {count > 0 && (
              <span
                aria-hidden="true"
                className="plivix-grow-x h-3 min-w-1 rounded-r-sm bg-accent-primary transition-[width] duration-500"
                // Leaves room for the number behind the longest bar
                style={{ width: `calc((100% - 2.5rem) * ${count / max})` }}
              />
            )}
            <span className="text-caption-md-medium text-primary tabular-nums">{count}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Columns({ columns, empty }: { columns: TBar[]; empty: string }) {
  const max = Math.max(...columns.map(({ count }) => count), 0);
  if (!max) return <HomeCardEmpty art="chart">{empty}</HomeCardEmpty>;
  return (
    <ul className="flex h-full gap-2 px-2 pt-2">
      {columns.map(({ key, name, count }) => (
        <li
          key={key}
          title={`Week of ${name}: ${count}`}
          className="flex min-w-0 flex-1 flex-col rounded-sm hover:bg-layer-transparent-hover"
        >
          <span className="flex min-h-0 flex-1 flex-col items-center justify-end gap-1 border-b border-subtle-1">
            <span className="text-caption-md-medium text-primary tabular-nums">{count}</span>
            {count > 0 && (
              <span
                aria-hidden="true"
                className="plivix-grow-y w-6 max-w-full rounded-t-sm bg-accent-primary transition-[height] duration-500"
                style={{ height: `calc((100% - 1.5rem) * ${count / max})` }}
              />
            )}
          </span>
          <span className="truncate pt-1.5 text-center text-caption-sm-regular text-tertiary">{name}</span>
        </li>
      ))}
    </ul>
  );
}

function Tile({ label, value, isAlert }: { label: string; value: number; isAlert?: boolean }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-subtle bg-surface-1 px-4 py-3 shadow-raised-100">
      <span className="text-caption-md-medium text-tertiary">{label}</span>
      <span className={cn("text-h3-semibold text-primary", isAlert && value > 0 && "text-danger-primary")}>
        <CountUp value={value} />
      </span>
    </div>
  );
}

/** What is open, late and finished, over all spaces or the chosen ones */
export const ReportsDashboard = observer(function ReportsDashboard() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { selectedProjects } = useAnalytics();
  const { getStateById } = useProjectState();
  const { getUserDetails } = useMember();
  const { getProjectById } = useProject();
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { data: profile } = useUserProfile();
  const { data, error } = useSWR(
    // A closed task window loads the numbers again
    peekIssue ? null : `PLIVIX_REPORTS_${workspaceSlug}`,
    () => fetchTasks(workspaceSlug),
    { keepPreviousData: true }
  );

  if (error && !data)
    return <p className="p-8 text-body-xs-regular text-danger-primary">The reports could not be loaded.</p>;
  if (!data)
    return (
      <div className="grid gap-4 p-5 sm:grid-cols-2 md:p-8 lg:grid-cols-3" aria-hidden="true">
        {[1, 2, 3, 4, 5, 6].map((key) => (
          <div key={key} className="h-60 animate-pulse rounded-xl bg-layer-1" />
        ))}
      </div>
    );

  const tasks = data.tasks.filter(
    ({ project_id }) => !selectedProjects.length || selectedProjects.includes(project_id ?? "")
  );
  const groupOf = (task: TIssue) => getStateById(task.state_id)?.group ?? "backlog";
  /** The longest bars, and all others together */
  const longest = (counts: Map<string, number>, nameOf: (key: string) => string): TBar[] => {
    const bars = orderBy(
      [...counts].map(([key, total]) => ({ key, name: nameOf(key), count: total })),
      ["count", "name"],
      ["desc", "asc"]
    );
    if (bars.length <= ROWS) return bars;
    const others = bars.slice(ROWS - 1).reduce((total, bar) => total + bar.count, 0);
    return [...bars.slice(0, ROWS - 1), { key: "others", name: "Others", count: others }];
  };

  const today = startOfDay(new Date());
  const inAWeek = addDays(today, 7);
  const open = tasks.filter((task) => !["completed", "cancelled"].includes(groupOf(task)));
  const dueOf = (task: TIssue) => getDate(task.target_date);
  const overdue = open.filter((task) => (dueOf(task) ?? today) < today);
  const dueSoon = open.filter((task) => {
    const due = dueOf(task);
    return !!due && due >= today && due < inAWeek;
  });

  const byStatus = countBy(tasks, (task) => [groupOf(task)]);
  const byPriority = countBy(open, (task) => [task.priority ?? "none"]);
  const byPerson = countBy(open, ({ assignee_ids }) => (assignee_ids?.length ? assignee_ids : ["nobody"]));
  const bySpace = countBy(open, ({ project_id }) => [project_id]);

  const thisWeek = startOfWeek(today, { weekStartsOn: profile?.start_of_the_week });
  const weeks = Array.from({ length: WEEKS }, (_, index) => addWeeks(thisWeek, index - WEEKS + 1));
  const finished = tasks.flatMap(({ completed_at }) => (completed_at ? new Date(completed_at) : []));
  const doneByWeek = weeks.map((week) => ({
    key: week.toISOString(),
    name: format(week, "MMM d"),
    count: finished.filter((date) => date >= week && date < addWeeks(week, 1)).length,
  }));

  const openTask = (projectId: string | null, issueId: string) => {
    if (projectId) setPeekIssue({ workspaceSlug, projectId, issueId });
  };
  const list = (items: TIssue[], empty: string) =>
    items.length ? (
      orderBy(items, [({ target_date }) => target_date], ["asc"])
        .slice(0, 50)
        .map((task) => <TaskRow key={task.id} task={task} openTask={openTask} />)
    ) : (
      <HomeCardEmpty art="rest">{empty}</HomeCardEmpty>
    );

  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <IssuePeekOverview />
      {data.hasMore && (
        <p className="text-caption-md-regular text-tertiary">
          These numbers are over the newest {data.tasks.length.toLocaleString()} tasks.
        </p>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile label="Open tasks" value={open.length} />
        <Tile label="In progress" value={byStatus.get("started") ?? 0} />
        <Tile label="Overdue" value={overdue.length} isAlert />
        <Tile label="Done this week" value={doneByWeek.at(-1)?.count ?? 0} />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <HomeCard title="Tasks by status">
          <Bars
            bars={STATUS_NAMES.map(([key, name]) => ({ key, name, count: byStatus.get(key) ?? 0 }))}
            empty="There are no tasks yet."
          />
        </HomeCard>
        <HomeCard title="Open tasks by assignee">
          <Bars
            bars={longest(byPerson, (id) =>
              id === "nobody" ? "Unassigned" : (getUserDetails(id)?.display_name ?? "Former member")
            )}
            empty="There are no open tasks."
          />
        </HomeCard>
        <HomeCard title="Open tasks by priority">
          <Bars
            bars={PRIORITY_NAMES.map(([key, name]) => ({ key, name, count: byPriority.get(key) ?? 0 }))}
            empty="There are no open tasks."
          />
        </HomeCard>
        <HomeCard title="Tasks done each week">
          <Columns columns={doneByWeek} empty="No task was finished in the last 8 weeks." />
        </HomeCard>
        <HomeCard title={`Overdue (${overdue.length})`}>{list(overdue, "Nothing is late.")}</HomeCard>
        <HomeCard title={`Due in the next 7 days (${dueSoon.length})`}>
          {list(dueSoon, "Nothing is due in the next 7 days.")}
        </HomeCard>
        {!selectedProjects.length && (
          <HomeCard title="Open tasks by space">
            <Bars
              bars={longest(bySpace, (id) => getProjectById(id)?.name ?? "Space")}
              empty="There are no open tasks."
            />
          </HomeCard>
        )}
      </div>
    </div>
  );
});
