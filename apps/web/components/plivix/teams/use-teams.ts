/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import { plivixService } from "@/services/plivix.service";

export const useTeams = (workspaceSlug: string) => {
  const { data, error, mutate } = useSWR(`PLIVIX_TEAMS_${workspaceSlug}`, () => plivixService.teams(workspaceSlug));
  return { teams: data, error: error as unknown, refresh: () => mutate() };
};
