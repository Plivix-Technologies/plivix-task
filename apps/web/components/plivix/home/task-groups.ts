/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { startOfDay } from "date-fns";
import { orderBy } from "lodash-es";
import type { TIssue } from "@plane/types";
import { getDate } from "@plane/utils";

export const TASK_GROUPS = ["today", "overdue", "priorities", "upcoming", "all", "done"] as const;
export type TTaskGroup = (typeof TASK_GROUPS)[number];

const dueOf = (task: TIssue) => {
  const date = getDate(task.target_date);
  return date ? startOfDay(date).getTime() : null;
};

/** The tasks of a person by what to do about them. A task can be in more than one group. */
export const groupTasks = (
  tasks: TIssue[] | undefined,
  isDone: (task: TIssue) => boolean
): Record<TTaskGroup, TIssue[]> => {
  const today = startOfDay(new Date()).getTime();
  // Tasks without a date come last
  const open = orderBy(
    (tasks ?? []).filter((task) => !isDone(task)),
    [(task) => dueOf(task) ?? Number.MAX_SAFE_INTEGER]
  );
  return {
    today: open.filter((task) => dueOf(task) === today),
    overdue: open.filter((task) => (dueOf(task) ?? today) < today),
    priorities: orderBy(
      open.filter(({ priority }) => priority === "urgent" || priority === "high"),
      [({ priority }) => priority],
      ["desc"]
    ),
    upcoming: open.filter((task) => (dueOf(task) ?? today) > today),
    all: open,
    done: orderBy((tasks ?? []).filter(isDone), ["completed_at"], ["desc"]),
  };
};
