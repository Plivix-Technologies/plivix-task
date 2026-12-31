/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

type TRow = { id: string; project_id?: string | null; archived_at?: string | null };

/** Removes what someone else deleted: what is here for a space and not in the full list that the server just gave */
export const forgetGone = <T extends TRow>(map: Record<string, T>, projectId: string, rows: { id: string }[]) => {
  const found = new Set(rows.map(({ id }) => id));
  for (const row of Object.values(map))
    if (row.project_id === projectId && !row.archived_at && !found.has(row.id)) delete map[row.id];
};
