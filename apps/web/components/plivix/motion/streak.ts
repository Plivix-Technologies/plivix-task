/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { addDays, differenceInCalendarDays, isSameDay, startOfDay } from "date-fns";
import { orderBy, uniqBy } from "lodash-es";
import type { TIssue } from "@plane/types";
import { getDate } from "@plane/utils";

/** Nobody has fixed working days here, so a free weekend does not end a streak */
const MOST_DAYS_OFF = 2;

/** Numbers of one person, from all tasks that they have */
export const getDayNumbers = (tasks: TIssue[], groupOf: (task: TIssue) => string | undefined, now = new Date()) => {
  const isDone = (task: TIssue) => groupOf(task) === "completed";
  const isOpen = (task: TIssue) => !["completed", "cancelled"].includes(groupOf(task) ?? "");
  const today = startOfDay(now);
  const finishedAt = tasks.flatMap((task) => (task.completed_at && isDone(task) ? [new Date(task.completed_at)] : []));
  const days = orderBy(
    uniqBy(
      finishedAt.map((date) => startOfDay(date)),
      Number
    ),
    [Number],
    ["desc"]
  );

  let streak = 0;
  let next = today;
  for (const day of days) {
    if (differenceInCalendarDays(next, day) > MOST_DAYS_OFF + (streak ? 1 : 0)) break;
    streak += 1;
    next = day;
  }

  const due = tasks.filter((task) => {
    const date = getDate(task.target_date);
    return !!date && startOfDay(date) <= today;
  });
  const wasFinishedToday = ({ completed_at }: TIssue) => !!completed_at && isSameDay(new Date(completed_at), today);
  return {
    /** Days on which the person finished a task, without a longer break between them */
    streak,
    /** Tasks that were finished today */
    finished: finishedAt.filter((date) => isSameDay(date, today)).length,
    /** Open tasks that are due today or late */
    left: due.filter(isOpen).length,
    /** One of the tasks finished today had to be done by today */
    hadDue: due.some((task) => isDone(task) && wasFinishedToday(task)),
    /** The last seven days, today as the last one */
    week: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(today, index - 6);
      return { date, hasFinished: days.some((day) => isSameDay(day, date)) };
    }),
  };
};
export type TDayNumbers = ReturnType<typeof getDayNumbers>;
