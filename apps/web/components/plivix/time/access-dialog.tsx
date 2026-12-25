/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { TTeam } from "@/services/plivix.service";
import { timeAccessService } from "@/services/time-access.service";
import type { TTimeAccess } from "@/services/time-access.service";
import { FormDialog } from "../form-dialog";
import { PeopleField, TEXT_FIELD } from "../people-field";

const CHOICES = [
  { access: "self", label: "Only their own time", about: "Nobody else's time or screenshots" },
  { access: "people", label: "Chosen people", about: "A team, some people, or both" },
  { access: "everyone", label: "Everyone", about: "The time and screenshots of the whole workspace" },
] as const;

const EXTRAS = [
  { key: "live_view", label: "Live screen", about: "Watch the screen of these people while they work" },
  { key: "remote_control", label: "Remote control", about: "Use the computer of these people" },
] as const;

type Props = {
  workspaceSlug: string;
  name: string;
  /** What is saved now */
  rule: TTimeAccess;
  teams: TTeam[];
  onClose: () => void;
  onSaved: (rule: TTimeAccess) => void;
};

/** Mount it with a new key for each person */
export function AccessDialog({ workspaceSlug, name, rule, teams, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState(rule);
  const change = (changes: Partial<TTimeAccess>) => setDraft((current) => ({ ...current, ...changes }));
  const isOwnOnly = draft.access === "self";
  const isComplete = draft.access !== "people" || !!draft.team_id || !!draft.people_ids.length;

  return (
    <FormDialog
      isOpen
      onClose={onClose}
      title={`What ${name} sees`}
      submitLabel="Save"
      canSubmit={isComplete}
      onSubmit={async () => {
        const extras = isOwnOnly ? { live_view: false, remote_control: false } : {};
        onSaved(await timeAccessService.save(workspaceSlug, { ...draft, ...extras }));
      }}
    >
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1.5 text-body-xs-medium text-secondary">Time and screenshots of</legend>
        {CHOICES.map(({ access, label, about }) => (
          <label key={access} className="flex cursor-pointer items-start gap-2 py-1">
            <input
              type="radio"
              name="access"
              className="mt-1 accent-[var(--brand-default)]"
              checked={draft.access === access}
              onChange={() => change({ access })}
            />
            <span className="text-body-sm-medium text-primary">
              {label}
              <span className="block text-body-xs-regular text-tertiary">{about}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {draft.access === "people" && (
        <>
          {!!teams.length && (
            <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
              Team
              <select
                value={draft.team_id ?? ""}
                onChange={(event) => change({ team_id: event.target.value || null })}
                className={TEXT_FIELD}
              >
                <option value="">No team</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <PeopleField
            label="People"
            value={draft.people_ids}
            onChange={(people_ids) => change({ people_ids })}
            exclude={[rule.user_id]}
          />
        </>
      )}
      {!isOwnOnly && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1.5 text-body-xs-medium text-secondary">Also allow</legend>
          {EXTRAS.map(({ key, label, about }) => (
            <label key={key} className="flex cursor-pointer items-start gap-2 py-1">
              <input
                type="checkbox"
                className="mt-1 accent-[var(--brand-default)]"
                checked={draft[key]}
                onChange={(event) => change({ [key]: event.target.checked })}
              />
              <span className="text-body-sm-medium text-primary">
                {label}
                <span className="block text-body-xs-regular text-tertiary">{about}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
    </FormDialog>
  );
}
