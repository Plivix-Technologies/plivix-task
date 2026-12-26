/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { Avatar } from "@makeplane/propel/components/avatar";
import { getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";

export const TEXT_FIELD =
  "h-9 w-full rounded-md border border-strong bg-surface-1 px-3 text-body-sm-regular text-primary outline-none placeholder:text-placeholder focus:border-accent-strong";

type Props = {
  label: string;
  value: string[];
  onChange: (ids: string[]) => void;
  /** People who are not offered, such as who is already in */
  exclude?: string[];
  /** Who can be chosen, else everyone of the workspace */
  people?: string[];
};

/** Choose people of the workspace, with a search */
export const PeopleField = observer(function PeopleField({
  label,
  value,
  onChange,
  exclude = [],
  people: offered,
}: Props) {
  const {
    getUserDetails,
    workspace: { workspaceMemberIds },
  } = useMember();
  const [search, setSearch] = useState("");
  const people = (offered ?? workspaceMemberIds ?? [])
    .filter((id) => !exclude.includes(id))
    .flatMap((id) => getUserDetails(id) ?? [])
    .filter((user) =>
      `${user.display_name} ${user.first_name} ${user.last_name}`.toLowerCase().includes(search.trim().toLowerCase())
    );

  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 text-body-xs-medium text-secondary">{label}</legend>
      <input
        aria-label="Search people"
        value={search}
        placeholder="Search people"
        onChange={(event) => setSearch(event.target.value)}
        className={TEXT_FIELD}
      />
      <div className="vertical-scrollbar mt-1.5 scrollbar-sm max-h-56 overflow-y-auto rounded-md border border-subtle p-1">
        {people.map((user) => (
          <label
            key={user.id}
            className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-body-xs-regular text-primary hover:bg-layer-transparent-hover"
          >
            <input
              type="checkbox"
              className="accent-[var(--brand-default)]"
              checked={value.includes(user.id)}
              onChange={() =>
                onChange(value.includes(user.id) ? value.filter((id) => id !== user.id) : [...value, user.id])
              }
            />
            <Avatar
              size="sm"
              alt=""
              fallback={user.display_name[0]?.toUpperCase()}
              src={getFileURL(user.avatar_url ?? "")}
            />
            <span className="truncate">{user.display_name}</span>
          </label>
        ))}
        {!people.length && <p className="px-2 py-1.5 text-body-xs-regular text-tertiary">Nobody found.</p>}
      </div>
    </fieldset>
  );
});
