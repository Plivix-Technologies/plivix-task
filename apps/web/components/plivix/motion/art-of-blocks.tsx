/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { setEmptyArt } from "@plane/blocks/empty-state";
import type { CompactAssetType, DetailedAssetType } from "@plane/blocks/empty-state";
import { EmptyArt } from "./empty-art";
import type { TEmptyArt } from "./empty-art";

/** Which of our pictures stands for a picture of Plane. One that is not here stays as it was. */
const ART: Partial<Record<CompactAssetType | DetailedAssetType, TEmptyArt>> = {
  activity: "recent",
  archive: "saved",
  "archived-cycle": "saved",
  "archived-module": "saved",
  "archived-work-item": "saved",
  changelog: "doc",
  comment: "chat",
  cycle: "recent",
  dashboard: "chart",
  draft: "doc",
  epic: "goal",
  "error-404": "lost",
  estimate: "chart",
  export: "mail",
  inbox: "mail",
  initiative: "goal",
  intake: "mail",
  "invalid-link": "lost",
  link: "saved",
  members: "team",
  milestone: "goal",
  module: "spaces",
  "no-access": "lock",
  note: "board",
  page: "doc",
  priority: "chart",
  project: "spaces",
  search: "search",
  "search-compact": "search",
  "server-error": "lost",
  state: "chart",
  stickies: "board",
  teamspace: "team",
  template: "doc",
  token: "lock",
  unknown: "search",
  view: "board",
  widget: "spaces",
  "work-item": "tasks",
  worklog: "recent",
};

/** Gives the empty states of `@plane/blocks` our own scenes. */
export function showOwnArt() {
  setEmptyArt((key, isCompact) => {
    const art = ART[key];
    return art && <EmptyArt art={art} className={isCompact ? "h-20" : "h-32"} />;
  });
}
