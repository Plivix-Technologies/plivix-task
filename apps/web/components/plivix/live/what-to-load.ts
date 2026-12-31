/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TLive } from "@/services/plivix.service";

/** The spaces whose mark is another one now, with those that came or went */
export const changedSpaces = (before: Record<string, string>, now: Record<string, string>) =>
  [...new Set([...Object.keys(before), ...Object.keys(now)])].filter((id) => before[id] !== now[id]);

const ANY_CASE = "i";

const TASK_DATA =
  /^(PLIVIX_(MY_TASKS|REPORTS|TASK_EXTRAS|FOLLOWERS|HIERARCHY|GOALS|RECENTS)_|WORKSPACE_RECENT_ACTIVITY_|PROJECT_ACTIVE_CYCLE_)/;
const SETUP_DATA =
  /^(PLIVIX_HIERARCHY_|WORKSPACE_(PARTIAL_PROJECTS|PROJECTS_ROLES_INFORMATION|STATES|MODULES|CYCLES|LABELS|ESTIMATES)_)/;
const PARTS: [part: "people" | "docs" | "goals" | "whiteboards" | "chat", keys: RegExp][] = [
  ["people", /^(WORKSPACE_MEMBERS_|PLIVIX_TEAMS_|PLIVIX_ORG_CHART_)/],
  ["docs", /^(PLIVIX_DOCS_|PROJECT_PAGES_)/],
  ["goals", /^PLIVIX_GOALS_/],
  ["whiteboards", /^PLIVIX_WHITEBOARDS_/],
  ["chat", /^PLIVIX_(CHANNELS|THREADS)_/],
];

const ofSpaces = (names: string, spaces: string[]) => new RegExp(`^(${names})_(${spaces.join("|")})(_|$)`, ANY_CASE);

/** The names of the data that has to be loaded again, for what shows data that SWR keeps */
export const keysToLoad = (before: TLive, now: TLive): RegExp[] => {
  const keys = PARTS.filter(([part]) => before[part] !== now[part]).map(([, names]) => names);
  const tasks = changedSpaces(before.tasks, now.tasks);
  // The progress of a sprint and of a list is counted from its tasks
  if (tasks.length)
    keys.push(TASK_DATA, ofSpaces("PLIVIX_SPACE_EXTRAS|PLIVIX_AUTOMATIONS|PROJECT_ALL_CYCLES|PROJECT_MODULES", tasks));
  const setup = changedSpaces(before.setup, now.setup);
  if (setup.length)
    keys.push(
      SETUP_DATA,
      ofSpaces(
        "PROJECT_(DETAILS|LABELS|MEMBERS|STATES|INTAKE_STATE|ESTIMATES|ALL_CYCLES|MODULES|VIEWS)|PLIVIX_SPACE_EXTRAS",
        setup
      )
    );
  return keys;
};

/** Everything that a page shows, for a person who asks for it. The rest is what the app needs to start, which would empty the screen. */
export const allKeys = (now: TLive): RegExp[] => [
  /^PLIVIX_/,
  ...keysToLoad({ ...now, people: "", docs: "", goals: "", whiteboards: "", chat: "", tasks: {}, setup: {} }, now),
];

export type TList =
  | "projectIssues"
  | "cycleIssues"
  | "moduleIssues"
  | "projectViewIssues"
  | "workspaceIssues"
  | "profileIssues"
  | "archivedIssues";

const LISTS: [page: RegExp, list: TList][] = [
  [/^\/[^/]+\/projects\/([^/]+)\/archives\/issues/, "archivedIssues"],
  [/^\/[^/]+\/projects\/([^/]+)\/cycles\/[^/]+/, "cycleIssues"],
  [/^\/[^/]+\/projects\/([^/]+)\/modules\/[^/]+/, "moduleIssues"],
  [/^\/[^/]+\/projects\/([^/]+)\/views\/[^/]+/, "projectViewIssues"],
  [/^\/[^/]+\/projects\/([^/]+)\/issues/, "projectIssues"],
  [/^\/[^/]+\/workspace-views\/[^/]+/, "workspaceIssues"],
  [/^\/[^/]+\/profile\/[^/]+/, "profileIssues"],
];

/** The list of tasks on a page, and the space that it belongs to if it is of one space */
export const listOn = (pathname: string): { list: TList; projectId: string | undefined } | undefined => {
  for (const [page, list] of LISTS) {
    const match = page.exec(pathname);
    if (match) return { list, projectId: match[1] };
  }
  return undefined;
};
