/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TDayNumbers } from "./streak";

export type TQuest = { name: string; done: number; goal: number };

const MANY = 3;

/** What there is to win today. The crown of Plix is for all of them. */
export const getQuests = ({ finished, left, dueDone }: TDayNumbers): TQuest[] => [
  { name: "Finish a task", done: Math.min(finished, 1), goal: 1 },
  { name: `Finish ${MANY} tasks`, done: Math.min(finished, MANY), goal: MANY },
  // Nothing was due: there is nothing to clear, so there are two quests
  ...(left + dueDone > 0 ? [{ name: "Clear all that is due", done: dueDone, goal: left + dueDone }] : []),
];

export const isWon = (quests: TQuest[]) => quests.every(({ done, goal }) => done >= goal);
