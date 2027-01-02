/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { cn } from "@plane/utils";
import { Facet, Mascot, Plix } from "./mascot";
import type { TMood } from "./mascot";

export type TEmptyArt =
  | "tasks"
  | "rest"
  | "calendar"
  | "recent"
  | "spaces"
  | "chart"
  | "goal"
  | "chat"
  | "saved"
  | "doc"
  | "board"
  | "team"
  | "office"
  | "mail"
  | "search"
  | "lost"
  | "lock";

const V = { light: "#c9bfff", near: "#8f7ff2", middle: "#6a59e0", shade: "#4d3dbd", dark: "#33268a" };
const PAPER = ["#fffaf0", "#f1e4c8", "#dcc9a0"];
const SUN = ["#ffc64a", "#ffb31a", "#ed8800"];
const LEAF = ["#8fd69b", "#46a758", "#2f7d3f"];
const WOOD = ["#d9a066", "#b87a3f", "#8c5828"];
const INK = "#1b1440";

/** Plix with its feet on `x`, `y` */
const On = ({ x, y, mood = "stand", size = 0.62 }: { x: number; y: number; mood?: TMood; size?: number }) => (
  <g transform={`translate(${x - 84 * size} ${y - 138 * size}) scale(${size})`}>
    <Plix mood={mood} />
  </g>
);

/** The line of a text, or of a drawing */
const Line = ({ d, color = V.light, width = 4 }: { d: string; color?: string; width?: number }) => (
  <path className="art-line" pathLength="1" d={d} fill="none" stroke={color} strokeWidth={width} />
);

/** A box that is seen from a corner. `x`, `y` is the corner of its top that is nearest. */
const Box = ({ x, y, w, h, colors }: { x: number; y: number; w: number; h: number; colors: string[] }) => {
  const half = w / 2;
  return (
    <>
      <Facet at={`${x},${y} ${x - w},${y - half} ${x - w},${y - half + h} ${x},${y + h}`} fill={colors[1]} />
      <Facet at={`${x},${y} ${x + w},${y - half} ${x + w},${y - half + h} ${x},${y + h}`} fill={colors[2]} />
      <Facet at={`${x},${y} ${x - w},${y - half} ${x},${y - w} ${x + w},${y - half}`} fill={colors[0]} />
    </>
  );
};
const BLUE = [V.light, V.near, V.middle];

/** All on a ground of 200 by 150 */
const ART: Record<Exclude<TEmptyArt, "tasks" | "rest">, ReactNode> = {
  // The first page turns over
  calendar: (
    <>
      <Facet at="52,88 142,88 150,142 44,142" fill={PAPER[1]} />
      <Facet at="54,88 144,88 146,138 52,138" fill={PAPER[0]} />
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <rect
          key={index}
          x={64 + (index % 3) * 26}
          y={index < 3 ? 106 : 121}
          width="17"
          height="10"
          fill={index === 4 ? SUN[1] : PAPER[1]}
          className={index === 4 ? "art-pop" : undefined}
        />
      ))}
      <g className="art-turn">
        <Facet at="54,99 144,99 146,138 52,138" fill={V.light} />
      </g>
      <Facet at="53,86 145,86 145,100 53,100" fill={V.middle} />
      <On x={98} y={86} />
    </>
  ),
  recent: (
    <>
      <Facet at="62,140 72,128 82,140" fill={V.dark} />
      <Facet at="118,140 128,128 138,140" fill={V.dark} />
      <Facet at="80,82 120,82 138,98 138,122 120,138 80,138 62,122 62,98" fill={V.middle} />
      <Facet at="83,89 117,89 131,101 131,119 117,131 83,131 69,119 69,101" fill={PAPER[0]} />
      <Facet at="100,89 117,89 131,101 131,119 117,131 100,131" fill={PAPER[1]} />
      <path className="art-hand-long" d="M100 111V94" stroke={INK} strokeWidth="4" />
      <path className="art-hand-short" d="M100 111h12" stroke={SUN[2]} strokeWidth="4" />
      <On x={100} y={82} />
    </>
  ),
  spaces: (
    <>
      <g className="art-drop" style={{ "--i": 0 } as React.CSSProperties}>
        <Box x={66} y={116} w={30} h={26} colors={LEAF} />
      </g>
      <g className="art-drop" style={{ "--i": 1 } as React.CSSProperties}>
        <Box x={134} y={116} w={30} h={26} colors={SUN} />
      </g>
      <g className="art-drop" style={{ "--i": 2 } as React.CSSProperties}>
        <Box x={100} y={98} w={32} h={44} colors={BLUE} />
      </g>
      <On x={100} y={84} />
    </>
  ),
  chart: (
    <>
      {[
        { x: 42, top: 122, colors: LEAF },
        { x: 84, top: 106, colors: SUN },
        { x: 130, top: 88, colors: BLUE },
      ].map(({ x, top, colors }, index) => (
        <g key={x} className="art-grow" style={{ "--i": index } as React.CSSProperties}>
          <Box x={x} y={top + 10} w={20} h={132 - top} colors={colors} />
        </g>
      ))}
      <On x={130} y={89} mood="wave" />
    </>
  ),
  goal: (
    <>
      <Facet at="100,84 126,84 176,142 118,142" fill={V.shade} />
      <Facet at="100,84 118,142 24,142" fill={V.near} />
      <Facet at="100,84 126,84 134,93 122,98 112,92 104,100 86,97" fill={PAPER[0]} />
      <path d="M134 90V28" stroke={WOOD[2]} strokeWidth="4" />
      <g className="art-flag">
        <Facet at="136,28 172,38 136,40" fill={SUN[0]} />
        <Facet at="172,38 136,40 136,54" fill={SUN[2]} />
      </g>
      <On x={101} y={86} size={0.56} />
    </>
  ),
  chat: (
    <>
      <Facet at="40,88 146,84 152,126 92,130 74,146 72,131 36,132" fill={V.middle} />
      <Facet at="40,88 146,84 92,130 36,132" fill={V.near} />
      <Facet at="92,130 74,146 72,131" fill={V.dark} />
      {[70, 93, 116].map((x, index) => (
        <circle
          key={x}
          cx={x}
          cy={109 - index}
          r="6"
          fill={PAPER[0]}
          className="art-dot"
          style={{ "--i": index } as React.CSSProperties}
        />
      ))}
      <On x={96} y={86} />
    </>
  ),
  saved: (
    <>
      <Facet at="40,124 154,124 154,142 40,142" fill={LEAF[1]} />
      <Facet at="48,128 154,128 154,138 48,138" fill={PAPER[1]} />
      <Facet at="50,106 146,106 146,124 50,124" fill={SUN[2]} />
      <Facet at="50,110 138,110 138,120 50,120" fill={PAPER[0]} />
      <Facet at="44,88 150,88 150,106 44,106" fill={V.middle} />
      <Facet at="52,92 150,92 150,102 52,102" fill={PAPER[1]} />
      <g className="art-ribbon">
        <Facet at="120,92 134,92 134,126 127,119 120,126" fill="#e5484d" />
      </g>
      <On x={94} y={88} />
    </>
  ),
  doc: (
    <>
      <Facet at="28,46 98,36 108,136 38,144" fill={V.near} />
      <Facet at="12,42 30,40 30,140 20,142" fill={V.light} />
      <Facet at="20,40 78,40 94,56 94,140 20,140" fill={PAPER[0]} />
      <Facet at="78,40 94,56 78,56" fill={PAPER[2]} />
      <Line d="M32 66h48" color={V.middle} width={5} />
      <Line d="M32 82h50" />
      <Line d="M32 96h44" />
      <Line d="M32 110h50" />
      <Line d="M32 124h26" />
      <On x={136} y={141} size={0.82} />
    </>
  ),
  board: (
    <>
      <path d="M34 142l16-34M104 142L88 108M69 30v10" stroke={WOOD[1]} strokeWidth="5" />
      <Facet at="18,38 120,38 120,114 18,114" fill={WOOD[1]} />
      <Facet at="24,44 114,44 114,108 24,108" fill={PAPER[0]} />
      <g className="art-pop">
        <Facet at="34,54 56,54 56,76 34,76" fill={SUN[0]} />
      </g>
      <Line d="M60 66c14-10 18 20 32 6" color={V.middle} width={4} />
      <Line d="M36 94h22l12-10 12 12 18-8" color={LEAF[1]} width={4} />
      <On x={150} y={141} size={0.7} mood="wave" />
    </>
  ),
  team: (
    <>
      <path d="M4 126c60 9 130 9 192 0" fill="none" stroke={WOOD[2]} strokeWidth="5" />
      <Facet at="168,128 186,106 194,124" fill={LEAF[1]} />
      <Facet at="168,128 194,124 184,138" fill={LEAF[2]} />
      <g transform="translate(4 62) scale(.48)">
        <Plix mood="stand" paper="green" />
      </g>
      <g transform="translate(58 30) scale(.72)">
        <Plix mood="stand" />
      </g>
      <g transform="translate(194 72) scale(-.42 .42)">
        <Plix mood="wave" paper="orange" />
      </g>
    </>
  ),
  office: (
    <>
      <path d="M100 142v-22" stroke={WOOD[2]} strokeWidth="9" />
      <Facet at="62,72 124,72 124,126 62,126" fill={WOOD[0]} />
      <Facet at="124,72 146,62 146,114 124,126" fill={WOOD[2]} />
      <Facet at="93,38 124,72 62,72" fill={WOOD[0]} />
      <Facet at="93,38 54,76 62,80 97,46" fill={V.shade} />
      <Facet at="93,38 118,28 158,66 130,78" fill={V.middle} />
      <circle cx="93" cy="92" r="19" fill={INK} />
      <clipPath id="plivix-art-hole">
        <path d="M74 20h110v80h-73a19 19 0 01-37-8z" />
      </clipPath>
      <g clipPath="url(#plivix-art-hole)">
        <g transform="translate(46 66) scale(.5)">
          <Plix mood="peek" />
        </g>
      </g>
      <path d="M93 118h-14" stroke={WOOD[2]} strokeWidth="5" />
    </>
  ),
  mail: (
    <>
      <g className="art-hover">
        <g transform="translate(34 4) scale(.84)">
          <Plix mood="fly" />
        </g>
        <path d="M96 102l-6 10M112 100l8 10" stroke={SUN[2]} strokeWidth="4" />
        <Facet at="78,110 132,106 136,138 82,142" fill={PAPER[0]} />
        <Facet at="78,110 132,106 108,128" fill={PAPER[1]} />
        <Facet at="82,142 104,125 78,110" fill={PAPER[2]} />
        <Facet at="103,121 113,120 114,129 104,130" fill="#e5484d" />
      </g>
    </>
  ),
  search: (
    <>
      <On x={72} y={141} size={0.86} mood="look" />
      <g className="art-search">
        <path d="M156 108l18 30" stroke={WOOD[2]} strokeWidth="9" />
        <circle cx="146" cy="88" r="23" fill={V.light} fillOpacity=".4" stroke={V.shade} strokeWidth="6" />
        <path d="M134 82l10-9" stroke="#fff" strokeWidth="4" />
      </g>
    </>
  ),
  lost: (
    <>
      <path d="M142 142V34" stroke={WOOD[2]} strokeWidth="7" />
      <g className="art-sign" style={{ "--i": 0 } as React.CSSProperties}>
        <Facet at="118,40 168,40 182,51 168,62 118,62" fill={SUN[1]} />
      </g>
      <g className="art-sign" style={{ "--i": 1 } as React.CSSProperties}>
        <Facet at="166,68 122,68 108,79 122,90 166,90" fill={LEAF[1]} />
      </g>
      <On x={66} y={141} size={0.86} mood="look" />
    </>
  ),
  lock: (
    <>
      <path d="M78 96V76a22 22 0 0144 0v20" fill="none" stroke={V.dark} strokeWidth="9" />
      <Facet at="56,92 144,92 144,142 56,142" fill={SUN[1]} />
      <Facet at="144,92 144,142 56,142" fill={SUN[2]} />
      <circle cx="100" cy="112" r="7" fill={INK} />
      <path d="M100 112v16" stroke={INK} strokeWidth="6" />
      <On x={100} y={56} size={0.4} mood="look" />
    </>
  ),
};

/** A picture for a place with nothing in it, folded from paper. Its things move once when it appears. */
export function EmptyArt({ art, className }: { art: TEmptyArt; className?: string }) {
  // Where tasks will come Plix waves, and where all is done it has a rest
  if (art === "tasks" || art === "rest")
    return <Mascot mood={art === "rest" ? "rest" : "wave"} className={cn("h-24", className)} />;
  return (
    <svg
      viewBox="0 0 200 150"
      aria-hidden="true"
      className={cn("plivix-art h-28 w-auto shrink-0 overflow-visible", className)}
    >
      {ART[art]}
    </svg>
  );
}
