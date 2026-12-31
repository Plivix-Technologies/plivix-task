/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { cn } from "@plane/utils";
import type { TOrgPerson } from "@/services/plivix.service";
import { CompanyCard, OrgCard } from "./org-card";
import type { TOrgActions } from "./org-card";
import type { TOrgNode } from "./org-tree";

type Shared = {
  workspaceSlug: string;
  nameOf: (person: TOrgPerson) => string;
  closed: string[];
  onToggle: (id: string) => void;
  found: string[];
  actions?: TOrgActions;
};

/** The width of a card, and the space around it */
const CARD = 256;
const SPACE = 10;
/** How far a list of reports is to the right of their manager, and where its line is */
const INDENT = 52;
const LINE_AT = 20;

const LINE = "absolute border-strong";

function Arrow({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 10 6" aria-hidden="true" className={cn("absolute h-1.5 w-2.5 text-tertiary", className)}>
      <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

type ToggleProps = { name: string; count: number; isOpen: boolean; onClick: () => void; className?: string };

function Toggle({ name, count, isOpen, onClick, className }: ToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-label={`${isOpen ? "Hide" : "Show"} who reports to ${name}`}
      onClick={onClick}
      className={cn(
        "absolute z-1 grid h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-strong bg-surface-1 px-1 text-caption-sm-medium text-tertiary hover:bg-layer-1 hover:text-primary",
        className
      )}
    >
      {isOpen ? <span aria-hidden="true" className="h-px w-2 bg-current" /> : `+${count}`}
    </button>
  );
}

/** People who all have no reports are listed below one another, which keeps a chart narrow. */
const isList = (nodes: TOrgNode[]) => nodes.length > 0 && nodes.every(({ reports }) => !reports.length);

function Person({ node, ...rest }: Shared & { node: TOrgNode }) {
  return (
    <OrgCard
      workspaceSlug={rest.workspaceSlug}
      person={node.person}
      name={rest.nameOf(node.person)}
      isFound={rest.found.includes(node.person.id)}
      actions={rest.actions}
    />
  );
}

/** Who reports to someone, with a line to each of them */
function Reports({ nodes, toggle, ...rest }: Shared & { nodes: TOrgNode[]; toggle?: ReactNode }) {
  return (
    <>
      <div className="relative h-7 w-px self-center">
        <span aria-hidden="true" className={cn(LINE, "inset-y-0 left-0 border-l")} />
        {toggle}
      </div>
      <ul className="m-0! flex items-start">
        {nodes.map((node, index) => {
          const isOpen = !rest.closed.includes(node.person.id);
          const hasList = isOpen && isList(node.reports);
          const isAlone = nodes.length === 1;
          // A list makes this wider to the right only, and the line goes to the middle of the card
          const left = SPACE + (hasList && isAlone ? INDENT : 0);
          const middle = hasList ? `${left + CARD / 2}px` : "50%";
          return (
            <li
              key={node.person.id}
              className={cn("relative flex flex-col pt-8", hasList ? "items-start" : "items-center")}
              style={{ paddingLeft: left, paddingRight: SPACE }}
            >
              {index > 0 && (
                <span aria-hidden="true" className={cn(LINE, "top-0 left-0 border-t")} style={{ width: middle }} />
              )}
              {index < nodes.length - 1 && (
                <span aria-hidden="true" className={cn(LINE, "top-0 right-0 border-t")} style={{ left: middle }} />
              )}
              <span aria-hidden="true" className={cn(LINE, "top-0 h-6 border-l")} style={{ left: middle }} />
              <span aria-hidden="true" className="absolute top-5" style={{ left: middle }}>
                <Arrow className="top-0 -left-[4.5px]" />
              </span>
              <Branch {...rest} node={node} />
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** A person with everyone below */
function Branch({ node, ...rest }: Shared & { node: TOrgNode }) {
  const { person, reports } = node;
  const isOpen = !rest.closed.includes(person.id);
  const toggle = (className: string) => (
    <Toggle
      name={rest.nameOf(person)}
      count={reports.length}
      isOpen={isOpen}
      onClick={() => rest.onToggle(person.id)}
      className={className}
    />
  );
  return (
    <>
      <Person {...rest} node={node} />
      {reports.length > 0 && !isOpen && (
        <div className="relative h-8 w-px self-center">
          <span aria-hidden="true" className={cn(LINE, "top-0 left-0 h-4 border-l")} />
          {toggle("top-5 left-0")}
        </div>
      )}
      {isOpen && isList(reports) && (
        <div className="relative" style={{ paddingLeft: INDENT }}>
          <span aria-hidden="true" className={cn(LINE, "top-0 h-7 border-l")} style={{ left: LINE_AT }} />
          <span className="absolute top-3.5" style={{ left: LINE_AT }}>
            {toggle("top-0 left-0")}
          </span>
          <ul className="m-0! flex flex-col gap-2 pt-7">
            {reports.map((report, index) => (
              <li key={report.person.id} className="relative">
                {/* The line bends to the last one, and goes on below the others */}
                <span
                  aria-hidden="true"
                  className={cn(LINE, "-top-2 h-[38px] rounded-bl-md border-b border-l")}
                  style={{ left: LINE_AT - INDENT, width: INDENT - LINE_AT - 5 }}
                />
                {index < reports.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={cn(LINE, "-top-2 -bottom-2 border-l")}
                    style={{ left: LINE_AT - INDENT }}
                  />
                )}
                <Arrow className="top-[26px] -left-3 -rotate-90" />
                <Person {...rest} node={report} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {isOpen && reports.length > 0 && !isList(reports) && (
        <Reports {...rest} nodes={reports} toggle={toggle("top-full left-0")} />
      )}
    </>
  );
}

/** The company at the top, and everyone below their manager */
export function OrgChart({ nodes, ...rest }: Shared & { nodes: TOrgNode[] }) {
  return (
    <div className="flex flex-col items-center">
      <CompanyCard actions={rest.actions} />
      <Reports {...rest} nodes={nodes} />
    </div>
  );
}
