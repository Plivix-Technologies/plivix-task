/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { orderBy } from "lodash-es";
import { EUserPermissions } from "@plane/constants";
import { useMember } from "@/hooks/store/use-member";
import type { TRoom } from "@/services/office.service";
import type { TTeam } from "@/services/plivix.service";
import { useTeams } from "../teams/use-teams";
import type { TOfficeStyle } from "./scene/layout";

export type TOfficeTeam = { id: string; name: string; color?: string; style: TOfficeStyle; offices: TRoom[] };
type TMember = { role?: unknown; company_role?: string | null };

const EXECUTIVES = { id: "executive", name: "Executive offices", color: "#c79a45", style: "executive" } as const;
/** Job titles of those who lead the company. "Sales executive" and "Product owner" are not among them. */
const LEADS =
  /\b(co-?)?founder\b|\bc[etofmpi]o\b|\bchief\b.*\bofficer\b|^(vice )?president\b|^chair(man|woman|person)?\b|\bmanaging director\b|^(business |company )?owner\b|^executive director\b/i;

const STYLES: [TOfficeStyle, RegExp][] = [
  ["development", /\bdev|develop|engineer|tech|software|\bit\b|\bqa\b|\bdata\b|programm/i],
  ["creative", /creativ|design|brand|market|media|content|video|\bart\b|studio/i],
  ["sales", /sale|business|growth|client|customer|account/i],
];

/** A team gets the offices that fit its work. A team with another name gets a look that no other team has yet. */
const stylesOf = (teams: TTeam[]): Map<string, TOfficeStyle> => {
  const styles = new Map<string, TOfficeStyle>();
  teams.forEach(({ id, name }) => {
    const fit = STYLES.find(([, words]) => words.test(name));
    if (fit) styles.set(id, fit[0]);
  });
  const order: TOfficeStyle[] = ["classic", "sales", "creative", "development"];
  teams.forEach(({ id }) => {
    if (styles.has(id)) return;
    const used = new Set(styles.values());
    styles.set(id, order.find((style) => !used.has(style)) ?? "classic");
  });
  return styles;
};

/**
 * The offices of each team, in the order that they came in. Someone in two teams has one office, in the first of them.
 * Who leads the company has an office in a part of its own: by job title, or as an admin who is in no team.
 */
export const groupByTeam = (
  offices: TRoom[],
  teams: TTeam[],
  memberOf: (id: string) => TMember | undefined
): TOfficeTeam[] => {
  const sorted = orderBy(teams, ({ name }) => name.toLowerCase());
  const styles = stylesOf(sorted);
  const teamOf = (room: TRoom) => sorted.find(({ member_ids }) => member_ids.includes(room.owner_id ?? ""));
  const isLead = (room: TRoom) => {
    const member = memberOf(room.owner_id ?? "");
    if (LEADS.test(member?.company_role?.trim() ?? "")) return true;
    return teams.length > 0 && !teamOf(room) && member?.role === EUserPermissions.ADMIN;
  };
  const leads = offices.filter(isLead);
  const others = offices.filter((room) => !leads.includes(room));
  const groups: TOfficeTeam[] = [
    { ...EXECUTIVES, offices: leads },
    ...sorted.map((team) => ({
      id: team.id,
      name: team.name,
      color: team.color,
      style: styles.get(team.id)!,
      offices: others.filter((room) => teamOf(room) === team),
    })),
  ].filter((group) => group.offices.length);
  const rest = others.filter((room) => !teamOf(room));
  if (!rest.length) return groups;
  return [...groups, { id: "", name: groups.length ? "Other offices" : "Offices", style: "classic", offices: rest }];
};

/** Puts offices under their teams. Without teams, or until they are loaded, offices are not divided by team. */
export const useOfficeTeams = (workspaceSlug: string) => {
  const { teams } = useTeams(workspaceSlug);
  const { memberMap } = useMember().workspace;
  return (offices: TRoom[]) => groupByTeam(offices, teams ?? [], (id) => memberMap?.[id]);
};
