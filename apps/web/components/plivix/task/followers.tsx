/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import useSWR from "swr";
import { Popover, PopoverContent, PopoverTrigger } from "@makeplane/propel/components/popover";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { AnimatedBell, AnimatedIcon } from "@plivix/icons/animated";
import { useMember } from "@/hooks/store/use-member";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import type { TTaskRef } from "@/services/plivix.service";
import { showFailure } from "../form-dialog";
import { PeopleField } from "../people-field";

/** Who gets the news of a task, with a list to change it */
export const TaskFollowers = observer(function TaskFollowers({ task }: { task: TTaskRef }) {
  const { workspaceSlug, projectId, issueId } = task;
  const { data: me } = useUser();
  const { allowPermissions } = useUserPermissions();
  const {
    project: { getProjectMemberIds },
  } = useMember();
  const { data: followers, mutate } = useSWR(`PLIVIX_FOLLOWERS_${issueId}`, () => plivixService.followers(task));
  if (!followers || !me) return null;

  const isEditor = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.PROJECT,
    workspaceSlug,
    projectId
  );
  const change = async (chosen: string[]) => {
    const added = chosen.filter((id) => !followers.includes(id));
    const removed = followers.filter((id) => !chosen.includes(id));
    void mutate(chosen, false);
    try {
      await Promise.all([
        ...added.map((id) => plivixService.follow(task, id)),
        ...removed.map((id) => plivixService.unfollow(task, id)),
      ]);
    } catch (error) {
      showFailure(error);
      void mutate();
    }
  };

  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Followers: ${followers.length}`}
            title="Followers"
            className="flex h-7 items-center gap-1 rounded-md px-1.5 text-body-xs-medium text-secondary hover:bg-layer-transparent-hover"
          />
        }
      >
        <AnimatedIcon icon={AnimatedBell} size={16} />
        {followers.length}
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end">
        <div className="w-60">
          <PeopleField
            label="Followers get news of this task"
            value={followers}
            onChange={(chosen) => void change(chosen)}
            people={isEditor ? (getProjectMemberIds(projectId, true) ?? undefined) : [me.id]}
          />
        </div>
      </PopoverContent>
    </Popover>
  );
});
