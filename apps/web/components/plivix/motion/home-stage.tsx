/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { cn } from "@plane/utils";
import { useProjectState } from "@/hooks/store/use-project-state";
import { useMyTasks } from "../use-my-tasks";
import { Facet } from "./mascot";
import { Perch } from "./perch";
import { getQuests, isWon } from "./quests";
import type { TQuest } from "./quests";
import { StreakChip } from "./streak-chip";
import { getDayNumbers } from "./streak";

type TSky = { sky: string; far: [string, string]; near: [string, string]; ground: string; ink: string };

/** The light of the day, in the colours of folded paper */
const SKIES = {
  morning: {
    sky: "#ffe3b8",
    far: ["#f7b98a", "#ec9f78"],
    near: ["#a99bf5", "#8878e6"],
    ground: "#6a59e0",
    ink: "#2c2163",
  },
  afternoon: {
    sky: "#d9e6ff",
    far: ["#b5c6f7", "#9db1ef"],
    near: ["#8f7ff2", "#7767e4"],
    ground: "#5a49cf",
    ink: "#2c2163",
  },
  evening: {
    sky: "#2c2163",
    far: ["#43359b", "#382b85"],
    near: ["#5a49cf", "#4d3dbd"],
    ground: "#1f1749",
    ink: "#ffffff",
  },
} satisfies Record<string, TSky>;

export type TPartOfDay = keyof typeof SKIES;

const STARS = [
  [300, 24],
  [352, 52],
  [418, 18],
  [470, 44],
  [520, 20],
];

/** The sun, or the moon with its stars. It keeps its size, where the hills are as wide as the page. */
const Sky = ({ part }: { part: TPartOfDay }) =>
  part === "evening" ? (
    <svg viewBox="290 0 330 80" aria-hidden="true" className="absolute top-2 right-[18%] h-18 w-auto max-md:-right-2">
      <g className="stage-sun">
        <Facet at="556,18 572,14 586,22 592,36 580,30 568,32 560,42 552,32" fill="#ffe9a8" />
      </g>
      {STARS.map(([x, y], index) => (
        <path
          key={x}
          className="stage-star"
          style={{ "--i": index } as React.CSSProperties}
          d={`M${x} ${y - 5}l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5z`}
          fill="#ffe9a8"
        />
      ))}
    </svg>
  ) : (
    <svg
      viewBox="550 10 60 60"
      aria-hidden="true"
      className="absolute top-4 right-[24%] h-13 w-auto max-md:top-3 max-md:right-[33%] max-md:h-10"
    >
      <g className="stage-sun">
        <Facet at="552,40 560,20 580,12 600,20 608,40 600,60 580,68 560,60" fill="#ffc64a" />
        <Facet at="580,12 600,20 608,40 600,60 580,68" fill="#ffb31a" />
      </g>
    </svg>
  );

/** Hills of folded paper, which stand on the right and are cut off above */
const Hills = ({ part }: { part: TPartOfDay }) => {
  const { far, near, ground } = SKIES[part];
  return (
    <svg
      viewBox="0 0 640 150"
      preserveAspectRatio="xMaxYMax slice"
      aria-hidden="true"
      className="absolute inset-0 size-full"
    >
      <g className="stage-far">
        <Facet at="250,150 372,82 430,150" fill={far[0]} />
        <Facet at="372,82 470,150 430,150" fill={far[1]} />
        <Facet at="450,150 604,84 640,98 640,150" fill={far[0]} />
      </g>
      <g className="stage-near">
        <Facet at="330,150 480,104 520,150" fill={near[0]} />
        <Facet at="480,104 590,150 520,150" fill={near[1]} />
      </g>
      <Facet at="380,150 500,130 640,125 640,150" fill={ground} />
    </svg>
  );
};

function Quest({ quest: { name, done, goal } }: { quest: TQuest }) {
  const hasWon = done >= goal;
  return (
    <li className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-3 max-md:flex-col max-md:gap-1 max-md:px-2 max-md:py-2.5">
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-7 shrink-0", hasWon && "plivix-pop")}>
        <path
          d="M12 1.500l3 6.800 7.400.8-5.500 5 1.500 7.300-6.400-3.700-6.400 3.700 1.500-7.300-5.500-5 7.400-.8z"
          fill={hasWon ? "#ffb31a" : "var(--bg-layer-3)"}
        />
        {hasWon && <path d="M12 1.500l3 6.800 7.400.8-5.500 5 1.500 7.300-6.400-3.700z" fill="#ed8800" />}
      </svg>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 max-md:w-full">
        <span className="flex justify-between gap-2 text-body-xs-medium text-primary max-md:flex-col max-md:items-center max-md:gap-0 max-md:text-center max-md:text-caption-md-medium">
          <span className="md:truncate">{name}</span>
          <span className="shrink-0 text-tertiary tabular-nums">
            {done}/{goal}
          </span>
        </span>
        <span className="block h-2 overflow-hidden rounded-full bg-layer-3 max-md:hidden">
          <span
            className="block h-full origin-left rounded-full bg-[#46a758] transition-transform duration-500"
            style={{ transform: `scaleX(${done / goal})` }}
          />
        </span>
      </span>
    </li>
  );
}

type Props = { part: TPartOfDay; title: ReactNode; about?: ReactNode };

/** The top of Home: the light of the day, Plix, the streak and what there is to win today. */
export const HomeStage = observer(function HomeStage({ part, title, about }: Props) {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { tasks } = useMyTasks(workspaceSlug);
  const { getStateById } = useProjectState();
  const { sky, ink } = SKIES[part];
  const quests = tasks && getQuests(getDayNumbers(tasks, (task) => getStateById(task.state_id)?.group));
  const hasCrown = !!quests && isWon(quests);
  const hour = new Date().getHours();

  return (
    <section aria-label="Today" className="shrink-0 rounded-2xl border border-subtle bg-surface-1">
      <div className="plivix-stage relative h-36 rounded-t-[15px] max-md:h-32" style={{ background: sky, color: ink }}>
        <div className="absolute inset-0 overflow-hidden rounded-t-[15px]">
          <Sky part={part} />
          <Hills part={part} />
        </div>
        <div className="relative flex h-full max-w-[62%] flex-col items-start justify-center gap-2 px-6 max-md:px-4">
          {title}
          {about && <p className="text-body-xs-regular opacity-80">{about}</p>}
          <StreakChip />
        </div>
        <Perch
          mood={hour >= 22 || hour < 5 ? "rest" : "stand"}
          hasCrown={hasCrown}
          className="absolute right-[9%] bottom-2 h-27 max-md:right-3 max-md:h-22"
        />
      </div>
      {quests && (
        <ul aria-label="To win today" className="flex divide-x divide-subtle">
          {quests.map((quest) => (
            <Quest key={quest.name} quest={quest} />
          ))}
        </ul>
      )}
    </section>
  );
});

export const partOfDay = (hour: number): TPartOfDay => (hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening");
