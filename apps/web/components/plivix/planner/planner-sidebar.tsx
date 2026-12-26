/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { startOfDay } from "date-fns";
import { observer } from "mobx-react";
import { Calendar } from "@makeplane/propel/components/calendar";
import { getDate } from "@plane/utils";
import { useUserProfile } from "@/hooks/store/user";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { useMyTasks } from "../use-my-tasks";
import { PlannerTask } from "./planner-task";
import { usePlannerDate } from "./use-planner-date";

const SHOWN = 30;

/** A small calendar, and the tasks that still need a day */
export const PlannerSidebar = observer(function PlannerSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const { data: profile } = useUserProfile();
  const { date, setDate } = usePlannerDate();
  const { tasks, isDone, openTask } = useMyTasks(workspaceSlug);
  const open = (tasks ?? []).filter((task) => !isDone(task));
  const today = startOfDay(new Date());
  const backlog = [
    {
      id: "overdue",
      title: "Overdue",
      tasks: open.filter(({ target_date }) => (getDate(target_date) ?? today) < today),
    },
    {
      id: "no_date",
      title: "No date",
      tasks: open.filter(({ target_date, start_date }) => !target_date && !start_date),
    },
  ];
  return (
    <SectionSidebar title="Planner">
      {/* Days of the usual size are wider than the sidebar */}
      <div className="flex justify-center [&_td]:size-8 [&_td>button]:size-8 [&_th]:size-8">
        <Calendar
          key={`${date.getFullYear()}-${date.getMonth()}`}
          mode="single"
          selected={date}
          defaultMonth={date}
          onSelect={(day) => day && setDate(day)}
          weekStartsOn={profile?.start_of_the_week}
          showOutsideDays
        />
      </div>
      {backlog.map(({ id, title, tasks: items }) => (
        <SidebarGroup key={id} id={id} title={tasks ? `${title} (${items.length})` : title}>
          <div className="flex flex-col gap-1.5 px-1">
            {items.slice(0, SHOWN).map((task) => (
              <PlannerTask key={task.id} task={task} isDone={false} onOpen={() => openTask(task.project_id, task.id)} />
            ))}
            {tasks && !items.length && <SidebarNote>Nothing here</SidebarNote>}
          </div>
        </SidebarGroup>
      ))}
    </SectionSidebar>
  );
});
