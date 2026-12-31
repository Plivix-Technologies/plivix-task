/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import {
  PROJECT_ALL_CYCLES,
  PROJECT_ESTIMATES,
  PROJECT_LABELS,
  PROJECT_MEMBERS,
  PROJECT_MODULES,
} from "@plane/constants";
import { useProjectEstimates } from "@/hooks/store/estimates";
import { useCycle } from "@/hooks/store/use-cycle";
import { useLabel } from "@/hooks/store/use-label";
import { useMember } from "@/hooks/store/use-member";
import { useModule } from "@/hooks/store/use-module";
import { useUserPermissions } from "@/hooks/store/user";

const WHEN_OPENED = { revalidateOnFocus: false };

/**
 * Loads the tags, lists, sprints, estimates and people of a space for a task that is opened outside of it, such as
 * from Home or Reports. The keys are those of the pages of a space, so there nothing is loaded twice.
 */
export const useSpaceData = (workspaceSlug: string, projectId: string) => {
  const { getProjectRoleByWorkspaceSlugAndProjectId } = useUserPermissions();
  const { fetchProjectLabels } = useLabel();
  const { fetchModulesSlim, fetchModules } = useModule();
  const { fetchAllCycles } = useCycle();
  const { getProjectEstimates } = useProjectEstimates();
  const {
    project: { fetchProjectMembers },
  } = useMember();
  const role = getProjectRoleByWorkspaceSlugAndProjectId(workspaceSlug, projectId);

  useSWR(PROJECT_LABELS(projectId, role), () => fetchProjectLabels(workspaceSlug, projectId), WHEN_OPENED);
  useSWR(PROJECT_MEMBERS(projectId, role), () => fetchProjectMembers(workspaceSlug, projectId), WHEN_OPENED);
  useSWR(PROJECT_ESTIMATES(projectId, role), () => getProjectEstimates(workspaceSlug, projectId), WHEN_OPENED);
  useSWR(PROJECT_ALL_CYCLES(projectId, role), () => fetchAllCycles(workspaceSlug, projectId), WHEN_OPENED);
  useSWR(
    PROJECT_MODULES(projectId, role),
    () => Promise.all([fetchModulesSlim(workspaceSlug, projectId), fetchModules(workspaceSlug, projectId)]),
    WHEN_OPENED
  );
};
