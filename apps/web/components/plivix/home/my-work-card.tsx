/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { startOfDay } from "date-fns";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { PriorityIcon, StateGroupIcon } from "@plane/blocks/icons";
import { ChevronRightOutline } from "@makeplane/propel/icons";
import type { TIssue } from "@plane/types";
import { cn, getDate, renderFriendlyDate } from "@plane/utils";
import { useProjectState } from "@/hooks/store/use-project-state";
import { HomeCard, HomeCardEmpty, HomeRow } from "./card";

type Props = {
  title?: string;
  tasks: TIssue[] | undefined;
  isDone: (task: TIssue) => boolean;
  openTask: (projectId: string | null, issueId: string) => void;
  className?: string;
};

const TABS = ["To do", "Done"] as const;

export const TaskRow = observer(function TaskRow({ task, openTask }: { task: TIssue } & Pick<Props, "openTask">) {
  const { getStateById } = useProjectState();
  const status = getStateById(task.state_id);
  const due = getDate(task.target_date);
  const isOverdue =
    !!due && due < startOfDay(new Date()) && !["completed", "cancelled"].includes(status?.group ?? "backlog");
  return (
    <HomeRow
      icon={<StateGroupIcon stateGroup={status?.group ?? "backlog"} color={status?.color} size="md" />}
      name={task.name}
      onClick={() => openTask(task.project_id, task.id)}
    >
      {task.priority && task.priority !== "none" && <PriorityIcon priority={task.priority} />}
      {due && (
        <span className={cn("text-caption-md-regular text-secondary", isOverdue && "text-danger-primary")}>
          {renderFriendlyDate(due)}
        </span>
      )}
    </HomeRow>
  );
});

/** The person's tasks by when they are due. */
export const MyWorkCard = observer(function MyWorkCard({
  title = "My Work",
  tasks,
  isDone,
  openTask,
  className,
}: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("To do");
  const [closed, setClosed] = useState<string[]>([]);

  const today = startOfDay(new Date()).getTime();
  const due = (task: TIssue) => {
    const date = getDate(task.target_date);
    return date ? startOfDay(date).getTime() : null;
  };
  const byDate = (items: TIssue[]) => orderBy(items, [(task) => due(task) ?? 0], ["asc"]);
  const open = byDate((tasks ?? []).filter((task) => !isDone(task)));
  const done = orderBy((tasks ?? []).filter(isDone), ["completed_at"], ["desc"]);
  const groups = [
    { title: "Today", items: open.filter((task) => due(task) === today) },
    { title: "Overdue", items: open.filter((task) => (due(task) ?? today) < today) },
    { title: "Next", items: open.filter((task) => (due(task) ?? today) > today) },
    { title: "Unscheduled", items: open.filter((task) => due(task) === null) },
  ];

  return (
    <HomeCard
      title={title}
      className={className}
      actions={
        <div className="flex gap-1" role="group" aria-label="My Work">
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
              className={cn(
                "rounded-md px-2 py-1 text-caption-md-medium text-tertiary hover:bg-layer-transparent-hover max-md:px-3 max-md:py-2",
                tab === name && "bg-accent-subtle text-accent-primary"
              )}
            >
              {name}
            </button>
          ))}
        </div>
      }
    >
      {tasks && tab === "Done" && !done.length && (
        <HomeCardEmpty art="tasks">The tasks you finish will show here.</HomeCardEmpty>
      )}
      {tab === "Done" && done.slice(0, 50).map((task) => <TaskRow key={task.id} task={task} openTask={openTask} />)}
      {tasks && tab === "To do" && !open.length && <HomeCardEmpty art="rest">You have no open tasks.</HomeCardEmpty>}
      {tasks &&
        tab === "To do" &&
        open.length > 0 &&
        groups.map(({ title: group, items }) => {
          const isOpen = !closed.includes(group);
          return (
            <div key={group}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setClosed(isOpen ? [...closed, group] : closed.filter((name) => name !== group))}
                className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-caption-md-semibold text-secondary hover:bg-layer-transparent-hover max-md:h-10"
              >
                <ChevronRightOutline className={cn("size-3.5 transition-transform", isOpen && "rotate-90")} />
                {group}
                <span className="font-normal text-tertiary">{items.length}</span>
              </button>
              {isOpen && items.map((task) => <TaskRow key={task.id} task={task} openTask={openTask} />)}
            </div>
          );
        })}
    </HomeCard>
  );
});
