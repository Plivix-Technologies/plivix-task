/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useMember } from "@/hooks/store/use-member";
import { plivixService } from "@/services/plivix.service";
import type { TOrgPerson } from "@/services/plivix.service";
import { FormDialog } from "../form-dialog";
import { TEXT_FIELD } from "../people-field";
import { withEveryoneBelow } from "./org-tree";
import { useOrgChart } from "./use-org-chart";

/** Someone who has no account in the workspace yet */
const NO_ACCOUNT = "";

type Props = {
  workspaceSlug: string;
  /** Empty for a new card */
  person?: TOrgPerson;
  /** Who a new card reports to */
  managerId: string | null;
  isOpen: boolean;
  onClose: () => void;
};

export const OrgPersonDialog = observer(function OrgPersonDialog(props: Props) {
  const { workspaceSlug, person, managerId, isOpen, onClose } = props;
  const {
    getUserDetails,
    workspace: { workspaceMemberIds },
  } = useMember();
  const { chart, nameOf, refresh } = useOrgChart(workspaceSlug);
  const [userId, setUserId] = useState(NO_ACCOUNT);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [manager, setManager] = useState("");

  const people = chart?.people ?? [];
  const taken = new Set(people.filter(({ id }) => id !== person?.id).map(({ user_id }) => user_id));
  const members = (workspaceMemberIds ?? []).filter((id) => !taken.has(id));
  const below = person ? withEveryoneBelow(people, person.id) : [];

  useEffect(() => {
    if (!isOpen) return;
    setUserId(person ? (person.user_id ?? NO_ACCOUNT) : (members[0] ?? NO_ACCOUNT));
    setName(person?.name ?? "");
    setTitle(person?.title ?? "");
    setManager((person ? person.manager_id : managerId) ?? "");
    // oxlint-disable-next-line react/exhaustive-deps -- a chart that is loaded again must not undo what is typed
  }, [isOpen]);

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={person ? "Edit person" : "Add person"}
      submitLabel={person ? "Save" : "Add"}
      canSubmit={!!userId || !!name.trim()}
      onSubmit={async () => {
        const data = {
          user_id: userId || null,
          name: userId ? "" : name.trim(),
          title: title.trim(),
          manager_id: manager || null,
        };
        if (person) await plivixService.updateOrgPerson(workspaceSlug, person.id, data);
        else await plivixService.createOrgPerson(workspaceSlug, data);
        void refresh();
      }}
    >
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Person
        <select value={userId} onChange={(event) => setUserId(event.target.value)} className={TEXT_FIELD}>
          {members.map((id) => {
            const user = getUserDetails(id);
            return (
              <option key={id} value={id}>
                {`${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim() || user?.display_name}
              </option>
            );
          })}
          <option value={NO_ACCOUNT}>Someone who has not joined yet</option>
        </select>
      </label>
      {!userId && (
        <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
          Name
          <input
            value={name}
            maxLength={255}
            placeholder="e.g. Sam Lee"
            onChange={(event) => setName(event.target.value)}
            className={TEXT_FIELD}
          />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Job title
        <input
          value={title}
          maxLength={255}
          placeholder="e.g. Software Engineer"
          onChange={(event) => setTitle(event.target.value)}
          className={TEXT_FIELD}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Reports to
        <select value={manager} onChange={(event) => setManager(event.target.value)} className={TEXT_FIELD}>
          <option value="">No one</option>
          {people
            .filter(({ id }) => !below.includes(id))
            .map((one) => (
              <option key={one.id} value={one.id}>
                {nameOf(one)}
              </option>
            ))}
        </select>
      </label>
    </FormDialog>
  );
});
