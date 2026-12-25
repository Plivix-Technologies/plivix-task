/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { EUserPermissions } from "@plane/constants";
import { getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import { timeAccessService } from "@/services/time-access.service";
import type { TTimeAccess } from "@/services/time-access.service";
import { AccessDialog } from "./access-dialog";

const OWN_ONLY = { access: "self", people_ids: [], team_id: null, live_view: false, remote_control: false } as const;

export const AccessList = observer(function AccessList({ workspaceSlug }: { workspaceSlug: string }) {
  const { data: me } = useUser();
  const {
    getUserDetails,
    workspace: { workspaceMemberIds, getWorkspaceMemberDetails },
  } = useMember();
  const [editing, setEditing] = useState<string | undefined>();
  const {
    data: rules,
    error,
    mutate,
  } = useSWR(`PLIVIX_TIME_ACCESS_${workspaceSlug}`, () => timeAccessService.list(workspaceSlug));
  const { data: teams = [] } = useSWR(`PLIVIX_TEAMS_${workspaceSlug}`, () => plivixService.teams(workspaceSlug));

  if (error)
    return (
      <p className="py-6 text-body-sm-regular text-tertiary">
        This could not be loaded. If time tracking was just turned on, try again in a minute.
      </p>
    );
  if (!rules) return <p className="py-6 text-body-sm-regular text-tertiary">Loading…</p>;

  const ruleOf = (userId: string): TTimeAccess =>
    rules.find(({ user_id }) => user_id === userId) ?? { user_id: userId, ...OWN_ONLY, people_ids: [] };

  const summaryOf = ({ access, people_ids, team_id, live_view, remote_control }: TTimeAccess) => {
    const team = teams.find(({ id }) => id === team_id)?.name;
    const people = people_ids.length === 1 ? "1 person" : people_ids.length ? `${people_ids.length} people` : undefined;
    const who = {
      self: "Only their own time",
      people: [team && `Team ${team}`, people].filter(Boolean).join(" and ") || "Nobody else yet",
      everyone: "Everyone",
    }[access];
    return [who, live_view && "live screen", remote_control && "remote control"].filter(Boolean).join(" · ");
  };

  const members = (workspaceMemberIds ?? []).flatMap((id) => {
    const user = getUserDetails(id);
    const role = Number(getWorkspaceMemberDetails(id)?.role ?? 0);
    // Guests don't track time and see nobody's
    return user && role > Number(EUserPermissions.GUEST) ? [user] : [];
  });
  const person = editing ? getUserDetails(editing) : undefined;

  return (
    <>
      <ul className="divide-y divide-subtle border-y border-subtle">
        {members.map((user) => (
          <li key={user.id} className="flex items-center gap-3 py-3">
            <Avatar
              size="md"
              alt=""
              fallback={user.display_name[0]?.toUpperCase()}
              src={getFileURL(user.avatar_url ?? "")}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-body-sm-medium text-primary">{user.display_name}</p>
              <p className="text-body-xs-regular text-tertiary">
                {user.id === me?.id ? "Everyone · live screen · remote control (owner)" : summaryOf(ruleOf(user.id))}
              </p>
            </div>
            {user.id !== me?.id && (
              <Button
                variant="secondary"
                size="sm"
                stretch="auto"
                label="Change"
                aria-label={`Change what ${user.display_name} sees`}
                onClick={() => setEditing(user.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {person && (
        <AccessDialog
          key={person.id}
          workspaceSlug={workspaceSlug}
          name={person.display_name}
          rule={ruleOf(person.id)}
          teams={teams}
          onClose={() => setEditing(undefined)}
          onSaved={(saved) =>
            void mutate([...rules.filter(({ user_id }) => user_id !== saved.user_id), saved], { revalidate: false })
          }
        />
      )}
    </>
  );
});
