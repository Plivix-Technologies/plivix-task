/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TOrgPerson } from "@/services/plivix.service";

export type TOrgNode = { person: TOrgPerson; reports: TOrgNode[] };

/** The people below their managers. Who has no manager is at the top. */
export const treeOf = (people: TOrgPerson[], managerId: string | null = null): TOrgNode[] =>
  people
    .filter((person) => person.manager_id === managerId)
    .map((person) => ({ person, reports: treeOf(people, person.id) }));

/** The person and everyone below: who can't become the manager of the person */
export const withEveryoneBelow = (people: TOrgPerson[], id: string): string[] => [
  id,
  ...people.filter((person) => person.manager_id === id).flatMap((person) => withEveryoneBelow(people, person.id)),
];

/** The managers above the person, up to the top */
export const managersOf = (people: TOrgPerson[], id: string): string[] => {
  const managerId = people.find((person) => person.id === id)?.manager_id;
  return managerId ? [managerId, ...managersOf(people, managerId)] : [];
};
