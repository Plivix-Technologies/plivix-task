/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Mascot } from "./mascot";

export type TEmptyArt = "tasks" | "rest" | "calendar" | "recent" | "spaces" | "chart" | "goal";

const LINE = {
  fill: "none",
  stroke: "var(--art-line)",
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const ART: Record<Exclude<TEmptyArt, "tasks" | "rest">, ReactNode> = {
  // A page of the calendar turns over
  calendar: (
    <>
      <rect x="30" y="18" width="60" height="58" rx="8" fill="var(--art-3)" />
      <rect x="38" y="44" width="10" height="8" rx="2" fill="var(--art-2)" />
      <rect x="55" y="44" width="10" height="8" rx="2" fill="var(--art-2)" />
      <rect x="72" y="44" width="10" height="8" rx="2" fill="var(--art-2)" />
      <rect x="38" y="58" width="10" height="8" rx="2" fill="var(--art-2)" />
      <rect className="art-pop" x="55" y="58" width="10" height="8" rx="2" fill="var(--art-1)" />
      <path className="art-flip" d="M30 34h60v34a8 8 0 01-8 8H38a8 8 0 01-8-8z" fill="var(--art-2)" />
      <path d="M38 18h44a8 8 0 018 8v8H30v-8a8 8 0 018-8z" fill="var(--art-1)" />
      <path d="M44 13v10M76 13v10" {...LINE} />
    </>
  ),
  // The hands go back
  recent: (
    <>
      <circle cx="60" cy="48" r="31" fill="var(--art-3)" />
      <circle cx="60" cy="48" r="31" {...LINE} stroke="var(--art-2)" strokeWidth={5} />
      <path className="art-hand-long" d="M60 48V28" {...LINE} stroke="var(--art-1)" strokeWidth={4} />
      <path className="art-hand-short" d="M60 48h13" {...LINE} stroke="var(--art-1)" strokeWidth={4} />
      <circle cx="60" cy="48" r="3.5" fill="var(--art-1)" />
    </>
  ),
  // The three planes of the logo, as rooms that come together
  spaces: (
    <>
      <path className="art-from-left" d="M34 40l24 14v24L34 64z" fill="var(--art-1)" />
      <path className="art-from-right" d="M86 40L62 54v24l24-14z" fill="var(--art-2)" />
      <path className="art-from-top" d="M60 22l25 14-25 14-25-14z" fill="var(--art-3)" />
    </>
  ),
  chart: (
    <>
      <rect
        className="art-grow"
        style={{ "--i": 0 } as React.CSSProperties}
        x="30"
        y="52"
        width="14"
        height="24"
        rx="3"
        fill="var(--art-3)"
      />
      <rect
        className="art-grow"
        style={{ "--i": 1 } as React.CSSProperties}
        x="53"
        y="38"
        width="14"
        height="38"
        rx="3"
        fill="var(--art-2)"
      />
      <rect
        className="art-grow"
        style={{ "--i": 2 } as React.CSSProperties}
        x="76"
        y="22"
        width="14"
        height="54"
        rx="3"
        fill="var(--art-1)"
      />
      <path d="M24 78h72" {...LINE} />
    </>
  ),
  // A flag goes up on the top
  goal: (
    <>
      <path d="M18 78l28-36 14 16 12-10 30 30z" fill="var(--art-3)" />
      <path d="M46 42l14 16-10 20H18z" fill="var(--art-2)" />
      <path d="M46 42V14" {...LINE} />
      <path className="art-flag" d="M46 15l22 7-22 8z" fill="var(--art-1)" />
    </>
  ),
};

/** A small picture for a place with nothing in it. It moves once when it appears, and then stands still. */
export function EmptyArt({ art }: { art: TEmptyArt }) {
  // Where tasks will come Plix waves, and where all is done it has a rest
  if (art === "tasks" || art === "rest") return <Mascot mood={art === "rest" ? "rest" : "wave"} className="h-24" />;
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" className="plivix-art h-20 w-auto shrink-0 overflow-visible">
      {ART[art]}
    </svg>
  );
}
