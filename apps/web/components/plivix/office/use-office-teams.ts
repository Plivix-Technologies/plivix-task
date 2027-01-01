/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { orderBy } from "lodash-es";
import type { TRoom } from "@/services/office.service";
import type { TTeam } from "@/services/plivix.service";
import { useTeams } from "../teams/use-teams";

export type TOfficeTeam = { id: string; name: string; color?: string; offices: TRoom[] };

/** The offices of each team, in the order that they came in. Someone in two teams has one office, in the first of them. */
export const groupByTeam = (offices: TRoom[], teams: TTeam[]): TOfficeTeam[] => {
  const sorted = orderBy(teams, ({ name }) => name.toLowerCase());
  const teamOf = (room: TRoom) => sorted.find(({ member_ids }) => member_ids.includes(room.owner_id ?? ""));
  const groups = sorted
    .map((team) => ({
      id: team.id,
      name: team.name,
      color: team.color,
      offices: offices.filter((room) => teamOf(room) === team),
    }))
    .filter((group) => group.offices.length);
  const rest = offices.filter((room) => !teamOf(room));
  if (!rest.length) return groups;
  return [...groups, { id: "", name: groups.length ? "Other offices" : "Offices", offices: rest }];
};

/** Puts offices under their teams. Without teams, or until they are loaded, all offices are one group. */
export const useOfficeTeams = (workspaceSlug: string) => {
  const { teams } = useTeams(workspaceSlug);
  return (offices: TRoom[]) => groupByTeam(offices, teams ?? []);
};
