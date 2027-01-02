/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import type { TIssue } from "@plane/types";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useUser } from "@/hooks/store/user";
import { UserService } from "@/services/user.service";

const userService = new UserService();
const PAGE = 100;

export const fetchMyTasks = async (workspaceSlug: string, userId: string) => {
  const tasks: TIssue[] = [];
  for (let page = 0; page < 10; page += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each page tells if there is another
    const response = await userService.getUserProfileIssues(workspaceSlug, userId, {
      assignees: userId,
      per_page: PAGE,
      cursor: `${PAGE}:${page}:0`,
    });
    tasks.push(...(response.results as TIssue[]));
    if (!response.next_page_results) break;
  }
  return tasks;
};

/** The tasks of the person who is signed in, over all spaces. Call it in an observer. */
export const useMyTasks = (workspaceSlug: string) => {
  const { data: user } = useUser();
  const { getStateById } = useProjectState();
  const { peekIssue, setPeekIssue } = useIssueDetail();
  const { data: tasks, error } = useSWR(
    // A closed task window reloads the tasks, so a change made there shows at once
    user?.id && !peekIssue ? `PLIVIX_MY_TASKS_${workspaceSlug}_${user.id}` : null,
    () => fetchMyTasks(workspaceSlug, user?.id ?? ""),
    { keepPreviousData: true }
  );

  return {
    tasks,
    error,
    isDone: (task: TIssue) => ["completed", "cancelled"].includes(getStateById(task.state_id)?.group ?? ""),
    openTask: (projectId: string | null | undefined, issueId: string) => {
      if (projectId) setPeekIssue({ workspaceSlug, projectId, issueId });
    },
  };
};
