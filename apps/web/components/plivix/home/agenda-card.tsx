/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { addDays, format, isSameDay, isToday, startOfDay } from "date-fns";
import { observer } from "mobx-react";
import Link from "next/link";
import type { TIssue } from "@plane/types";
import { cn, getDate } from "@plane/utils";
import { DayMeetings, isOnDay } from "../office/day-meetings";
import { useMeetings } from "../office/use-meetings";
import { HomeCard, HomeCardEmpty } from "./card";
import { TaskRow } from "./my-work-card";

type Props = {
  workspaceSlug: string;
  tasks: TIssue[] | undefined;
  openTask: (projectId: string | null, issueId: string) => void;
  className?: string;
};

/** One day of the person's tasks, with the coming week to choose from. */
export const AgendaCard = observer(function AgendaCard({ workspaceSlug, tasks, openTask, className }: Props) {
  const today = startOfDay(new Date());
  const [day, setDay] = useState(today);
  const onDay = (date: Date) =>
    (tasks ?? []).filter((task) => {
      const to = getDate(task.target_date) ?? getDate(task.start_date);
      const from = getDate(task.start_date) ?? to;
      return !!from && !!to && startOfDay(from) <= date && startOfDay(to) >= date;
    });
  const { occurrences } = useMeetings(workspaceSlug, today, addDays(today, 7));
  const hasMeetings = (date: Date) => !!occurrences?.some((occurrence) => isOnDay(occurrence, date));
  const items = onDay(day);

  return (
    <HomeCard
      title="Agenda"
      className={className}
      actions={
        <Link href={`/${workspaceSlug}/planner`} className="text-caption-md-medium text-accent-primary hover:underline">
          Open Planner
        </Link>
      }
    >
      <div className="flex h-full flex-col">
        <div className="grid grid-cols-7 gap-1 px-1 pb-2">
          {Array.from({ length: 7 }, (_, index) => addDays(today, index)).map((date) => {
            const isChosen = isSameDay(date, day);
            return (
              <button
                key={date.toISOString()}
                type="button"
                aria-pressed={isChosen}
                aria-label={format(date, "EEEE d MMMM")}
                onClick={() => setDay(date)}
                className={cn(
                  "flex flex-col items-center rounded-md py-1 text-caption-sm-medium text-tertiary hover:bg-layer-transparent-hover",
                  isChosen && "bg-accent-subtle text-accent-primary"
                )}
              >
                {isToday(date) ? "Today" : format(date, "EEE")}
                <span className={cn("text-body-xs-semibold text-secondary", isChosen && "text-accent-primary")}>
                  {format(date, "d")}
                </span>
                <span
                  className={cn(
                    "size-1 rounded-full",
                    onDay(date).length || hasMeetings(date) ? "bg-accent-primary" : "bg-transparent"
                  )}
                />
              </button>
            );
          })}
        </div>
        <div className="flex-1">
          {tasks && !items.length && !hasMeetings(day) && (
            <HomeCardEmpty art="calendar">Nothing on this day.</HomeCardEmpty>
          )}
          <DayMeetings workspaceSlug={workspaceSlug} occurrences={occurrences} day={day} className="mx-1 mb-1" />
          {items.map((task) => (
            <TaskRow key={task.id} task={task} openTask={openTask} />
          ))}
        </div>
      </div>
    </HomeCard>
  );
});
