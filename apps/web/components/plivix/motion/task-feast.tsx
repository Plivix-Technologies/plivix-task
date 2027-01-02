/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useUser } from "@/hooks/store/user";
import { fetchMyTasks } from "../use-my-tasks";
import { FeastShow } from "./feast-show";
import { Flame } from "./flame";
import { PlixActor } from "./plix/actor";
import type { TActor } from "./plix/actor";
import type { TClipName } from "./plix/clips";
import { play } from "./sounds";
import { getDayNumbers } from "./streak";
import type { TDayNumbers } from "./streak";
import { isStill, onTaskFinished, sendPlane } from "./task-motion";

const PRAISE = ["Nicely done!", "One less to do!", "Great work!", "You are on a roll!", "That was quick!"];
const BANNER_MS = 4600;
/** The server has the change by then, and the tick on the task itself is over. Tasks finished meanwhile count too. */
const WAIT_MS = 900;
/** The plane with the task reaches the bar after this time, in seconds */
const PLANE = 0.95;
const BOUNCE = { type: "spring", visualDuration: 0.45, bounce: 0.45 } as const;

const storageKey = (userId: string) => `plivix_day_done_${userId}`;

type TFeast = TDayNumbers & { id: number; isDayDone: boolean };

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

/** The bar is twice the track's width and slides, so a bounce past the end never opens a gap on the left. */
const barAt = (share: number) => ({ x: `${(share - 1) * 50}%` });

/** How much of today is done. The bar goes from where it was to where it is now. */
function DayBar({ finished, left }: Pick<TFeast, "finished" | "left">) {
  const total = finished + left;
  return (
    <span className="relative block h-3.5 w-full overflow-hidden rounded-full bg-layer-3">
      <m.span
        initial={barAt((finished - 1) / total)}
        animate={barAt(finished / total)}
        transition={{ ...BOUNCE, delay: PLANE }}
        className="absolute inset-y-0 -left-full w-[200%] rounded-full bg-[#46a758] before:absolute before:inset-x-2 before:top-[3px] before:h-1 before:rounded-full before:bg-white/35"
      />
    </span>
  );
}

const TRICKS: TClipName[] = ["cheer", "spin", "dance", "hello"];

function Banner({ feast, onClose }: { feast: TFeast; onClose: () => void }) {
  const { id, finished, left, streak } = feast;
  const actor = useRef<TActor>(null);
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isStill()) return;
    const timers = [
      // The card is in its place by then
      setTimeout(
        () => {
          const box = bar.current?.getBoundingClientRect();
          if (!box) return;
          const share = finished / (finished + left);
          sendPlane({ x: box.left + box.width * share, y: box.top + box.height / 2 }, 600);
        },
        PLANE * 1000 - 600
      ),
      setTimeout(() => play("done", finished - 1), PLANE * 1000),
      setTimeout(() => actor.current?.play(TRICKS[finished % TRICKS.length]), PLANE * 1000 + 520),
    ];
    return () => timers.forEach(clearTimeout);
  }, [finished, left]);

  return (
    <m.button
      type="button"
      onClick={onClose}
      initial={{ y: 190 }}
      animate={{ y: 0 }}
      exit={{ y: 320, transition: { duration: 0.28, ease: [0.5, 0, 0.9, 0.5] } }}
      transition={{ type: "spring", visualDuration: 0.35, bounce: 0.3 }}
      className="pointer-events-auto absolute right-5 bottom-5 w-84 max-w-[calc(100vw-2rem)] text-left outline-none max-md:inset-x-4 max-md:bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] max-md:w-auto"
    >
      {/* Plix comes up behind the card and stands on its edge */}
      <span className="absolute bottom-full left-6 block h-28 [clip-path:inset(-120px_-90px_0)]">
        <PlixActor ref={actor} first="popUp" className="h-full translate-y-[3px] will-change-transform" />
      </span>
      <span className="relative flex flex-col gap-2 rounded-2xl border-2 border-b-[5px] border-subtle bg-surface-1 px-4 pt-3 pb-3.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-h6-semibold text-primary">{PRAISE[id % PRAISE.length]}</span>
          <span className="flex shrink-0 items-center gap-1 text-body-md-semibold text-[#d9650b] dark:text-[#ff9d45]">
            <Flame className="h-5" />
            <span className="sr-only">Streak in days:</span>
            {streak}
          </span>
        </span>
        <span ref={bar}>
          <DayBar finished={finished} left={left} />
        </span>
        <span className="text-caption-md-medium text-tertiary">
          {left ? `${plural(finished, "task")} done today, ${left} to go` : `${plural(finished, "task")} done today`}
        </span>
      </span>
    </m.button>
  );
}

/**
 * After the person finishes one of their tasks, Plix jumps up with how much of today is done and the streak. Once a
 * day, after the last task that is due today or late, the feast of the day takes the whole window.
 */
export const TaskFeast = observer(function TaskFeast({ workspaceSlug }: { workspaceSlug: string }) {
  const { data: me } = useUser();
  const { getStateById } = useProjectState();
  const {
    issue: { getIssueById },
  } = useIssueDetail();
  const [feast, setFeast] = useState<TFeast | null>(null);

  useEffect(() => {
    const userId = me?.id;
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let turn = 0;
    const look = async () => {
      const ours = turn;
      const tasks = await fetchMyTasks(workspaceSlug, userId).catch(() => null);
      if (ours !== turn || !tasks) return;
      const numbers = getDayNumbers(tasks, (task) => getStateById(task.state_id)?.group);
      // The server did not take the change, or the task is open again
      if (!numbers.finished) return;
      const today = new Date().toDateString();
      const isDayDone = !numbers.left && numbers.dueDone > 0 && localStorage.getItem(storageKey(userId)) !== today;
      if (isDayDone) localStorage.setItem(storageKey(userId), today);
      if (!isDayDone && isStill()) play("done", numbers.finished - 1);
      setFeast({ ...numbers, id: numbers.finished, isDayDone });
    };
    const stop = onTaskFinished((taskId) => {
      if (!getIssueById(taskId)?.assignee_ids?.includes(userId)) return;
      turn += 1;
      clearTimeout(timer);
      timer = setTimeout(() => void look(), WAIT_MS);
    });
    return () => {
      turn += 1;
      clearTimeout(timer);
      stop();
    };
  }, [workspaceSlug, me?.id, getIssueById, getStateById]);

  useEffect(() => {
    if (!feast || feast.isDayDone) return;
    const timer = setTimeout(() => setFeast(null), BANNER_MS);
    return () => clearTimeout(timer);
  }, [feast]);

  const close = () => setFeast(null);
  return (
    <div role="status" className="pointer-events-none fixed inset-0 z-[59] overflow-clip">
      <AnimatePresence>
        {feast &&
          (feast.isDayDone ? (
            <FeastShow key="day" numbers={feast} onClose={close} />
          ) : (
            <Banner key={feast.id} feast={feast} onClose={close} />
          ))}
      </AnimatePresence>
    </div>
  );
});
