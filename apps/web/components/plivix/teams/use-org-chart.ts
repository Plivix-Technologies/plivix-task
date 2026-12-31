/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useMember } from "@/hooks/store/use-member";
import { useUserPermissions } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import type { TOrgPerson } from "@/services/plivix.service";
import { showFailure } from "../form-dialog";

/** The org chart of the workspace. Use it in a component wrapped in `observer`. */
export const useOrgChart = (workspaceSlug: string) => {
  const { getUserDetails } = useMember();
  const { allowPermissions } = useUserPermissions();
  const { data, error, mutate } = useSWR(`PLIVIX_ORG_CHART_${workspaceSlug}`, () =>
    plivixService.orgChart(workspaceSlug)
  );

  const nameOf = (person: TOrgPerson) => {
    const user = person.user_id ? getUserDetails(person.user_id) : undefined;
    if (!user) return person.name || "Someone";
    return `${user.first_name} ${user.last_name}`.trim() || user.display_name;
  };

  /** Shows the new manager at once, and the old one again when it can't be saved */
  const move = async (id: string, managerId: string | null) => {
    if (!data) return;
    const people = data.people.map((person) => (person.id === id ? { ...person, manager_id: managerId } : person));
    void mutate({ ...data, people }, { revalidate: false });
    try {
      await plivixService.updateOrgPerson(workspaceSlug, id, { manager_id: managerId });
    } catch (failure) {
      showFailure(failure);
    }
    void mutate();
  };

  return {
    chart: data,
    error: error as unknown,
    refresh: () => mutate(),
    move,
    nameOf,
    canEdit: allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE),
  };
};
