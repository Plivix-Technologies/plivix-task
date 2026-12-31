/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TOrgPerson } from "@/services/plivix.service";
import { cn } from "@plane/utils";
import { OrgCard } from "./org-card";
import type { TOrgActions } from "./org-card";
import type { TOrgNode } from "./org-tree";
import { COLORS } from "./team-dialog";

/** The first color is as dark as the page in dark mode */
const BRANCH_COLORS = COLORS.slice(1);

type Props = {
  workspaceSlug: string;
  nodes: TOrgNode[];
  nameOf: (person: TOrgPerson) => string;
  closed: string[];
  onToggle: (id: string) => void;
  found: string[];
  actions?: TOrgActions;
  /** The color of the branch, which everyone in it has. The people at the top and right below them start one. */
  color?: string;
  depth?: number;
};

const LINE = "absolute bg-[var(--border-strong)]";

/** A row of people, each with their reports below. The lines are drawn by the cards that they lead to. */
export function OrgChart(props: Props) {
  const { nodes, depth = 0, color, ...rest } = props;
  return (
    <ul className="m-0! flex justify-center">
      {nodes.map(({ person, reports }, index) => {
        const branch = (depth > 1 && color) || BRANCH_COLORS[(index + depth) % BRANCH_COLORS.length];
        const isOpen = !rest.closed.includes(person.id);
        return (
          <li key={person.id} className={cn("relative flex flex-col items-center px-2", depth && "pt-6")}>
            {depth > 0 && (
              <>
                {index > 0 && <span aria-hidden="true" className={cn(LINE, "top-0 right-1/2 left-0 h-0.5")} />}
                {index < nodes.length - 1 && (
                  <span aria-hidden="true" className={cn(LINE, "top-0 right-0 left-1/2 h-0.5")} />
                )}
                <span aria-hidden="true" className={cn(LINE, "top-0 left-1/2 h-6 w-0.5 -translate-x-1/2")} />
              </>
            )}
            <OrgCard
              workspaceSlug={rest.workspaceSlug}
              person={person}
              name={rest.nameOf(person)}
              color={branch}
              reports={reports.length}
              isOpen={isOpen}
              isFound={rest.found.includes(person.id)}
              onToggle={() => rest.onToggle(person.id)}
              actions={rest.actions}
            />
            {isOpen && reports.length > 0 && (
              <>
                <span aria-hidden="true" className="h-8 w-0.5 bg-[var(--border-strong)]" />
                <OrgChart {...rest} nodes={reports} depth={depth + 1} color={branch} />
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
