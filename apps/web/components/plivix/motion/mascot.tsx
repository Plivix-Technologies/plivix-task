/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { cn } from "@plane/utils";

/** `cheer` jumps with its arms up, `wave` says hello, `rest` sleeps, and `peek` looks over an edge. */
export type TMood = "cheer" | "wave" | "rest" | "peek";

const INK = "#1c1540";

/**
 * Plix, the character of Plivix Tasks: a small violet animal with the three planes of the logo on its head. Set the
 * size with a height class. It blinks now and then, and stands still for people who prefer reduced motion.
 */
export function Mascot({ mood, className }: { mood: TMood; className?: string }) {
  const isAsleep = mood === "rest";
  return (
    <svg
      viewBox="0 0 120 130"
      aria-hidden="true"
      className={cn("plix w-auto shrink-0 overflow-visible", `plix-${mood}`, className)}
    >
      {mood !== "peek" && (
        <ellipse className="plix-shadow" cx="60" cy="124" rx="30" ry="4" fill="#1c1540" opacity=".16" />
      )}
      <g className="plix-body">
        {mood !== "peek" && (
          <>
            <ellipse cx="46" cy="119" rx="11" ry="6" fill="#4a3a99" />
            <ellipse cx="74" cy="119" rx="11" ry="6" fill="#4a3a99" />
          </>
        )}
        {/* The planes of the logo, as a crest */}
        <g className="plix-crest" transform="translate(-2 7)">
          <path d="M44 14l13 8v20l-13-8z" fill="#2c2163" />
          <path d="M57 3l20 11v14L57 17z" fill="#a99bf5" />
          <path d="M77 28v15l-10-6v-8z" fill="#d3cbff" />
        </g>
        <path
          className="plix-arm-left"
          d={mood === "cheer" ? "M26 80C15 74 8 64 7 51" : "M24 82c-9 1-14 8-13 16"}
          fill="none"
          stroke="#5747c4"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          className="plix-arm-right"
          d={mood === "cheer" || mood === "wave" ? "M94 80c11-6 18-16 19-29" : "M96 82c9 1 14 8 13 16"}
          fill="none"
          stroke="#5747c4"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path d="M60 30c26 0 40 15 40 42v17c0 20-14 30-40 30S20 109 20 89V72c0-27 14-42 40-42z" fill="#6f5fe2" />
        <path d="M60 78c17 0 26 8 26 21 0 11-9 17-26 17s-26-6-26-17c0-13 9-21 26-21z" fill="#b9adf8" />
        <ellipse cx="31" cy="79" rx="6" ry="4" fill="#ff8fa8" opacity=".75" />
        <ellipse cx="89" cy="79" rx="6" ry="4" fill="#ff8fa8" opacity=".75" />
        {isAsleep ? (
          <path
            d="M34 64c4 5 12 5 16 0M70 64c4 5 12 5 16 0"
            fill="none"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        ) : (
          <g className="plix-eyes">
            <circle cx="43" cy="62" r="13" fill="#fff" />
            <circle cx="77" cy="62" r="13" fill="#fff" />
            <circle cx="45" cy="63" r="7" fill={INK} />
            <circle cx="75" cy="63" r="7" fill={INK} />
            <circle cx="47.5" cy="60" r="2.5" fill="#fff" />
            <circle cx="77.5" cy="60" r="2.5" fill="#fff" />
          </g>
        )}
        {mood === "cheer" ? (
          <path d="M50 80h20c0 8-4 12-10 12s-10-4-10-12z" fill={INK} />
        ) : (
          <path
            d={isAsleep ? "M56 83c2 2 6 2 8 0" : "M52 81c4 5 12 5 16 0"}
            fill="none"
            stroke={INK}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        )}
      </g>
      {isAsleep && (
        <g
          className="plix-zzz"
          fill="none"
          stroke="#a99bf5"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M98 42h9l-9 11h9" />
          <path d="M110 22h7l-7 9h7" />
        </g>
      )}
    </svg>
  );
}
