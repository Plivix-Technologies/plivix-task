/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { goalService } from "@/services/goal.service";
import type { TGoal } from "@/services/goal.service";

export const percentOf = (progress: number) => Math.round(progress * 100);

/** The goals that the person can see. Use it in a component wrapped in `observer`. */
export const useGoals = (workspaceSlug: string) => {
  const { data: me } = useUser();
  const { allowPermissions } = useUserPermissions();
  const { data, error, mutate } = useSWR(`PLIVIX_GOALS_${workspaceSlug}`, () => goalService.goals(workspaceSlug));
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  return {
    goals: data,
    error: error as unknown,
    refresh: () => mutate(),
    /** Shows a goal as the server just gave it back */
    put: (goal: TGoal) =>
      void mutate((goals = []) =>
        goals.some(({ id }) => id === goal.id)
          ? goals.map((row) => (row.id === goal.id ? goal : row))
          : [...goals, goal]
      ),
    isMine: (goal: TGoal) => goal.owner_ids.includes(me?.id ?? ""),
    canEdit: (goal: TGoal) => isAdmin || goal.created_by === me?.id || goal.owner_ids.includes(me?.id ?? ""),
  };
};
