/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { cn } from "@plane/utils";

/**
 * `stand` looks around, `cheer` jumps with its wings out, `wave` lifts one wing, `rest` sleeps and opens one eye now
 * and then, `peek` looks over an edge, `look` searches, and `fly` beats its wings.
 */
export type TMood = "stand" | "cheer" | "wave" | "rest" | "peek" | "look" | "fly";

/** The sides of the folded paper, from the one in the light to the one in the shade */
type TPaper = [light: string, near: string, middle: string, shade: string, dark: string];

export const PAPERS = {
  violet: ["#c9bfff", "#8f7ff2", "#6a59e0", "#4d3dbd", "#33268a"],
  green: ["#b9e8c0", "#62bf72", "#3d9c50", "#2a7a3b", "#1b5728"],
  orange: ["#ffd9b0", "#ffa04d", "#f07a1d", "#c65a0a", "#8f3f05"],
} satisfies Record<string, TPaper>;
const INK = "#1b1440";
const CREAM = ["#fff6e3", "#f1dfb9"];
const BEAK = ["#ffb31a", "#ed8800"];

type FacetProps = { at: string; fill: string; className?: string };

/** One side of something that is folded from paper. The thin line closes the gap that is seen between two sides. */
export const Facet = ({ at, fill, className }: FacetProps) => (
  <polygon points={at} fill={fill} stroke={fill} strokeWidth=".6" strokeLinejoin="round" className={className} />
);

type PlixProps = {
  mood: TMood;
  paper?: keyof typeof PAPERS;
  /** Of paper too, for a day on which all is done */ hasCrown?: boolean;
};

/** Plix without its frame, 160 wide and 142 high, to put in a picture */
export function Plix({ mood, paper = "violet", hasCrown }: PlixProps) {
  const [light, near, middle, shade, dark] = PAPERS[paper];
  const isAsleep = mood === "rest";
  const hasBothWings = mood === "cheer" || mood === "fly";
  const isHeadOnly = mood === "peek";
  return (
    <g className={`plix plix-${mood}`}>
      <g className="plix-body">
        {!isHeadOnly && (
          <>
            {hasBothWings && (
              <g className="plix-wing-far">
                <Facet at="100,74 160,58 158,82" fill={middle} />
                <Facet at="100,74 158,82 140,98" fill={shade} />
                <Facet at="100,74 140,98 116,100" fill={dark} />
              </g>
            )}
            <g className="plix-tail">
              <Facet at="54,86 6,68 22,90" fill={shade} />
              <Facet at="54,86 22,90 42,106" fill={dark} />
            </g>
            {!isAsleep && (
              <g className="plix-legs" fill="none" stroke={BEAK[1]} strokeWidth="4.5" strokeLinejoin="round">
                <path d="M74 114l-2 23h14M72 137l-9 3" />
                <path d="M92 114l2 21h14M94 135l-9 3" />
              </g>
            )}
            <Facet at="66,54 46,82 40,104 82,92" fill={middle} />
            <Facet at="40,104 82,92 84,122 60,118" fill={shade} />
            <Facet at="66,54 120,54 122,88 82,92" fill={CREAM[0]} />
            <Facet at="82,92 122,88 104,116 84,122" fill={CREAM[1]} />
          </>
        )}
        <g className="plix-head">
          {hasCrown ? (
            <g className="plix-crown">
              <Facet at="74,20 69,-5 82,6 90,15" fill={BEAK[1]} />
              <Facet at="82,6 89,-10 98,4 107,-7 108,14 90,18" fill={BEAK[0]} />
            </g>
          ) : (
            <>
              <Facet at="78,17 68,0 91,15" fill={middle} />
              <Facet at="89,15 92,-7 105,13" fill={near} />
            </>
          )}
          <g className="plix-beak-low">
            <Facet at="123,45 148,47 120,57" fill={BEAK[1]} />
          </g>
          <g className="plix-beak-top">
            <Facet at="124,33 152,46 123,47" fill={BEAK[0]} />
          </g>
          <Facet at="62,44 78,16 104,12 92,38" fill={light} />
          <Facet at="104,12 128,30 92,38" fill={near} />
          <Facet at="62,44 92,38 88,70 64,64" fill={middle} />
          <Facet at="92,38 128,30 124,57 88,70" fill={CREAM[0]} />
          {isAsleep && <path className="plix-lid" d="M102 45q7 6 13-1" fill="none" stroke={INK} strokeWidth="3.4" />}
          <circle className="plix-eye" cx="109" cy="45" r="5.4" fill={INK} />
        </g>
        {!isHeadOnly && (
          <g className="plix-wing">
            <Facet at="88,70 28,86 50,104" fill={near} />
            <Facet at="88,70 50,104 73,111" fill={middle} />
            <Facet at="88,70 73,111 93,104" fill={shade} />
          </g>
        )}
      </g>
    </g>
  );
}

/**
 * Plix, the bird of Plivix Tasks, folded from paper like the logo. Set the size with a height class. It stands still
 * for people who prefer reduced motion.
 */
export function Mascot({ className, ...plix }: PlixProps & { className?: string }) {
  return (
    <svg
      viewBox={plix.mood === "peek" ? "50 -10 106 82" : "0 -10 160 152"}
      aria-hidden="true"
      className={cn("w-auto shrink-0 overflow-visible", className)}
    >
      <Plix {...plix} />
    </svg>
  );
}
