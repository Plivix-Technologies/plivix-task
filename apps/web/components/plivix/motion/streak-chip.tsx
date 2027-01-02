/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { cn } from "@plane/utils";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useMyTasks } from "../use-my-tasks";
import { Flame } from "./flame";
import { getDayNumbers } from "./streak";

/** The streak of the person who is signed in. The flame is gray until the first task of the day is finished. */
export const StreakChip = observer(function StreakChip() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { tasks } = useMyTasks(workspaceSlug);
  const { getStateById } = useProjectState();
  if (!tasks) return null;
  const { streak, finished } = getDayNumbers(tasks, (task) => getStateById(task.state_id)?.group);
  if (!streak) return null;
  const about = finished
    ? "You finished a task today. Come back tomorrow for the next day."
    : "Finish a task today to keep your streak.";
  return (
    <span
      title={about}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border border-subtle bg-surface-1 pr-3 pl-2 text-body-xs-semibold",
        finished ? "text-[#b9540a] dark:text-[#ff9d45]" : "text-tertiary"
      )}
    >
      <Flame isLit={finished > 0} className="h-4.5" />
      {streak} day streak
    </span>
  );
});
