/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** The parts of the app that have an item in the rail and a sidebar of their own. All else belongs to Home. */
export const SECTIONS = {
  spaces: "/workspace-views/all-issues",
  chat: "/chat",
  planner: "/planner",
  office: "/office",
  teams: "/teams",
  docs: "/docs",
  whiteboards: "/whiteboards",
  goals: "/goals",
  reports: "/analytics",
  settings: "/settings",
} as const;

export type TSection = keyof typeof SECTIONS;

/** A doc is a page of its space, and opens in Docs */
const DOC = /^\/projects\/[^/]+\/pages\/[^/]+/;

export const sectionOf = (pathname: string, workspaceSlug: string): TSection | "home" => {
  const path = pathname.slice(workspaceSlug.length + 1);
  if (DOC.test(path)) return "docs";
  if (/^\/(projects|workspace-views|browse|spaces)(\/|$)/.test(path)) return "spaces";
  const names = Object.keys(SECTIONS) as TSection[];
  return names.find((name) => path === SECTIONS[name] || path.startsWith(`${SECTIONS[name]}/`)) ?? "home";
};
