/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { cn } from "@plane/utils";

/** What a search looks for */
export const SEARCH_KINDS = [
  { key: "all", label: "All" },
  { key: "issue", label: "Tasks" },
  { key: "page", label: "Docs" },
  { key: "message", label: "Messages" },
  { key: "channel", label: "Channels" },
  { key: "module", label: "Lists" },
  { key: "project", label: "Spaces" },
] as const;

export type TSearchKind = (typeof SEARCH_KINDS)[number]["key"];

/** Starts the value of each line that the server found, so that the list does not filter it again */
export const FOUND = "found-";

/** So many of a kind show while the search looks for all */
export const FEW = 5;

type Props = { value: TSearchKind; onChange: (kind: TSearchKind) => void };

export function SearchKinds({ value, onChange }: Props) {
  return (
    <div role="group" aria-label="Search in" className="no-scrollbar flex gap-1.5 overflow-x-auto px-2 pt-3 pb-1">
      {SEARCH_KINDS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          // the text stays in the search box
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onChange(key)}
          className={cn(
            "h-7 shrink-0 rounded-full border border-subtle px-3 text-body-xs-medium text-secondary hover:bg-layer-transparent-hover",
            value === key && "border-accent-strong bg-accent-subtle text-accent-primary"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
