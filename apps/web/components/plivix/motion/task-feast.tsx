/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { observer } from "mobx-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { cn } from "@plane/utils";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useUser } from "@/hooks/store/user";
import { fetchMyTasks } from "../use-my-tasks";
import { Flame } from "./flame";
import { Mascot } from "./mascot";
import { EXIT } from "./motion-provider";
import { play } from "./sounds";
import { getDayNumbers } from "./streak";
import type { TDayNumbers } from "./streak";
import { burst, isStill, onTaskFinished, openLayer } from "./task-motion";
import { CountUp } from "./use-count-up";

const PRAISE = ["Nicely done!", "One less to do!", "Great work!", "You are on a roll!", "That was quick!"];
const BANNER_MS = 3800;
const DAY_MS = 7000;
/** The server has the change by then, and the tick on the task itself is over. Tasks finished meanwhile count too. */
const WAIT_MS = 900;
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
        transition={{ ...BOUNCE, delay: 0.35 }}
        className="absolute inset-y-0 -left-full w-[200%] rounded-full bg-[#46a758] before:absolute before:inset-x-2 before:top-[3px] before:h-1 before:rounded-full before:bg-white/35"
      />
    </span>
  );
}

function Banner({ feast, onClose }: { feast: TFeast; onClose: () => void }) {
  const { id, finished, left, streak } = feast;
  return (
    <m.button
      type="button"
      onClick={onClose}
      initial={{ y: 160, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 160, opacity: 0, transition: EXIT }}
      transition={BOUNCE}
      className="pointer-events-auto absolute right-4 bottom-4 flex w-80 max-w-[calc(100vw-2rem)] items-end gap-3 rounded-2xl border-2 border-b-[5px] border-subtle bg-surface-1 px-4 pt-3 pb-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent-strong max-md:inset-x-4 max-md:bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] max-md:w-auto"
    >
      <Mascot mood="cheer" className="-mt-9 h-21" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-body-md-semibold text-primary">{PRAISE[id % PRAISE.length]}</span>
          <span className="flex shrink-0 items-center gap-1 text-body-sm-semibold text-[#d9650b] dark:text-[#ff9d45]">
            <Flame className="h-4.5" />
            <span className="sr-only">Streak in days:</span>
            {streak}
          </span>
        </span>
        <DayBar finished={finished} left={left} />
        <span className="text-caption-md-medium text-tertiary">
          {left ? `${plural(finished, "task")} done today, ${left} to go` : `${plural(finished, "task")} done today`}
        </span>
      </span>
    </m.button>
  );
}

function DayDone({ feast, onClose }: { feast: TFeast; onClose: () => void }) {
  const plix = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isStill()) return;
    const timer = setTimeout(() => {
      const box = plix.current?.getBoundingClientRect();
      if (!box) return;
      const reach = Math.min(window.innerWidth, 620) / 2.2;
      burst(openLayer(1600), box.left + box.width / 2, box.top + box.height / 2, reach, 28);
    }, 420);
    return () => clearTimeout(timer);
  }, []);

  return (
    <m.button
      type="button"
      onClick={onClose}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: EXIT }}
      transition={BOUNCE}
      className="pointer-events-auto relative flex w-full max-w-88 flex-col items-center rounded-3xl border-2 border-b-[6px] border-subtle bg-surface-1 px-6 pt-7 pb-7 text-center shadow-overlay-200 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong"
    >
      <div ref={plix}>
        <Mascot mood="cheer" className="h-34" />
      </div>
      <span className="mt-4 text-h4-semibold text-primary">Today is done!</span>
      <span className="mt-1 text-body-sm-regular text-secondary">
        You finished {plural(feast.finished, "task")}. Nothing else is due.
      </span>
      <span className="mt-5 flex items-center gap-2 text-h5-semibold text-[#d9650b] dark:text-[#ff9d45]">
        <Flame className="h-8" />
        <span>
          <CountUp value={feast.streak} /> day streak
        </span>
      </span>
      <span aria-hidden="true" className="mt-4 flex gap-2">
        {feast.week.map(({ date, hasFinished }, index) => (
          <span key={date.toISOString()} className="flex flex-col items-center gap-1.5">
            <span className="text-caption-md-medium text-tertiary">{format(date, "EEEEE")}</span>
            <m.span
              initial={{ scale: hasFinished ? 0 : 1 }}
              animate={{ scale: 1 }}
              transition={{ ...BOUNCE, delay: 0.5 + index * 0.08 }}
              className={cn(
                "grid size-7 place-items-center rounded-full",
                hasFinished ? "bg-[#ff8a1f] text-white" : "bg-layer-3"
              )}
            >
              {hasFinished && (
                <svg
                  viewBox="0 0 16 16"
                  className="size-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
              )}
            </m.span>
          </span>
        ))}
      </span>
    </m.button>
  );
}

/**
 * After the person finishes one of their tasks, Plix jumps up with how much of today is done and the streak. Once a
 * day, after the last task that is due today or late, it does so in the middle of the page.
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
      play(isDayDone ? "feast" : "done", numbers.finished - 1);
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
    if (!feast) return;
    const timer = setTimeout(() => setFeast(null), feast.isDayDone ? DAY_MS : BANNER_MS);
    return () => clearTimeout(timer);
  }, [feast]);

  const close = () => setFeast(null);
  return (
    <div role="status" className="pointer-events-none fixed inset-0 z-[59] grid place-items-center px-6">
      <AnimatePresence>
        {feast?.isDayDone && (
          <m.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: EXIT }}
            onClick={close}
            className="pointer-events-auto absolute inset-0 bg-backdrop"
          />
        )}
        {feast &&
          (feast.isDayDone ? (
            <DayDone key="day" feast={feast} onClose={close} />
          ) : (
            <Banner key={feast.id} feast={feast} onClose={close} />
          ))}
      </AnimatePresence>
    </div>
  );
});
