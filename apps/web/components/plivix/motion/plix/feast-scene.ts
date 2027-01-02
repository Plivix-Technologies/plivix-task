/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { along, between, poseOf } from "./clips";
import type { TKey } from "./clips";
import { STAND, drawPlix, paintShapes } from "./model";
import type { TPose } from "./model";

/**
 * The feast of a day on which all is done, over the whole window: Plix lands on the streak and makes it jump to the
 * new number, winds up, spins itself golden, and unfolds. Each frame depends on the time alone.
 */
export const BEATS = {
  /** The page is covered */
  covered: 0.4,
  lands: 0.95,
  crouches: 1.72,
  jumps: 2.24,
  unfolds: 2.95,
  /** The words come in */
  tells: 3.45,
  /** All stands, and only hovers from here on */
  rests: 4.4,
};

export type TFeastScene = {
  width: number;
  height: number;
  streak: number;
  /** The task that was finished, from where the feast spreads */
  from: { x: number; y: number };
  /** The page before the feast turns golden */
  surface: string;
  grey: string;
  font: string;
};

const DEEP = "#2b1d80";
const VIOLET = "#4a38c4";
const RAY = "#5846d6";
const GOLD = "#ffb31a";
const FLAME = "#ff8a1f";

/** The same number for the same place, so that a piece does not jump between two frames */
const chance = (index: number, turn = 0) => {
  const value = Math.sin(index * 127.1 + turn * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const ramp = (time: number, start: number, end: number) => Math.min(Math.max((time - start) / (end - start), 0), 1);
const easeOut = (at: number) => 1 - (1 - at) ** 3;

const { lands, crouches, jumps, unfolds } = BEATS;

/** Plix through the whole feast, from its fall to its last pose */
const LINES: Partial<Record<keyof TPose, TKey[]>> = {
  crouch: [
    [crouches, 0],
    [crouches + 0.24, 0.3, "out"],
    [jumps - 0.06, 0.34],
    [jumps + 0.06, 0, "in"],
  ],
  stretch: [
    [crouches, 1],
    [crouches + 0.24, 0.74, "out"],
    [jumps - 0.06, 0.66],
    [jumps + 0.1, 1.36, "out"],
    [jumps + 0.3, 1.16],
    [unfolds - 0.14, 1.05],
    [unfolds - 0.02, 0.74, "in"],
    [unfolds + 0.1, 1.18, "out"],
    [unfolds + 0.8, 1, "soft"],
  ],
  y: [
    [jumps, 0],
    [jumps + 0.34, 0.8, "out"],
    [unfolds - 0.02, 0.74],
    [unfolds + 0.16, 0.8, "out"],
    [unfolds + 0.9, 0.38],
  ],
  hang: [
    [jumps, 0],
    [jumps + 0.12, 1, "out"],
  ],
  yaw: [
    [crouches, 0],
    [crouches + 0.3, -26, "out"],
    [jumps - 0.04, -32],
    [unfolds, 1440, "both"],
  ],
  wingL: [
    [crouches, 4],
    [crouches + 0.26, 74, "out"],
    [jumps - 0.04, 66],
    [jumps + 0.1, 20, "out"],
    [unfolds - 0.1, 0],
    [unfolds + 0.2, 116, "out"],
    [unfolds + 0.42, 84],
    [unfolds + 0.75, 98],
  ],
  sweep: [
    [crouches, 0],
    [crouches + 0.26, -40, "out"],
    [jumps, -40],
    [jumps + 0.1, 0],
  ],
  fan: [
    [crouches, 0.25],
    [crouches + 0.26, 0.9, "out"],
    [jumps + 0.1, 0.05],
    [unfolds - 0.02, 0.05],
    [unfolds + 0.5, 1.12, "over"],
  ],
  span: [
    [unfolds - 0.02, 1],
    [unfolds + 0.42, 2.25, "over"],
  ],
  tailFan: [
    [unfolds, 0.2],
    [unfolds + 0.5, 1.15, "over"],
  ],
  tailSpan: [
    [unfolds, 1],
    [unfolds + 0.5, 2.1, "over"],
  ],
  tail: [
    [unfolds, 0],
    [unfolds + 0.3, 24],
  ],
  crown: [
    [unfolds + 0.22, 0],
    [unfolds + 0.62, 1.05, "over"],
  ],
  crestFan: [
    [unfolds, 1],
    [unfolds + 0.3, 0.4],
  ],
  gold: [
    [jumps + 0.16, 0],
    [unfolds - 0.1, 1, "in"],
  ],
  size: [
    [jumps + 0.2, 1],
    [unfolds - 0.03, 0.72, "in"],
    [unfolds + 0.3, 1.16, "out"],
    [unfolds + 0.6, 0.94],
  ],
  brow: [
    [crouches, 0],
    [crouches + 0.2, 0.5, "out"],
    [jumps, 0.5],
    [jumps + 0.1, 0],
  ],
  eyes: [
    [crouches, 1],
    [crouches + 0.2, 0.68, "out"],
    [jumps, 0.62],
    [jumps + 0.06, 1],
  ],
  smile: [
    [jumps + 0.04, 0],
    [jumps + 0.12, 1],
    [unfolds + 1.15, 1],
    [unfolds + 1.35, 0.35],
  ],
  beak: [
    [unfolds, 0],
    [unfolds + 0.16, 0.8, "out"],
    [unfolds + 1.1, 0.9],
    [unfolds + 1.5, 0.5],
  ],
  headPitch: [
    [crouches, 0],
    [crouches + 0.24, 14, "out"],
    [jumps, 16],
    [jumps + 0.12, -8],
    [unfolds + 0.16, -14, "out"],
    [unfolds + 0.7, 0],
  ],
  crest: [
    [crouches, 0],
    [crouches + 0.3, -20, "out"],
    [jumps, -14],
    [jumps + 0.3, 30],
    [unfolds, 30],
    [unfolds + 0.3, 0],
  ],
};

/** It lands, looks at the number under its feet, and then at you */
const LOOKS: Partial<Record<keyof TPose, TKey[]>> = {
  headPitch: [
    [lands + 0.28, 0],
    [lands + 0.4, 22, "out"],
    [lands + 0.56, 22],
    [lands + 0.66, -4, "out"],
    [crouches, 0],
  ],
  lookY: [
    [lands + 0.24, 0],
    [lands + 0.34, -1],
    [lands + 0.54, -1],
    [lands + 0.6, 0.2],
    [crouches, 0],
  ],
  pupil: [
    [lands + 0.56, 1],
    [lands + 0.66, 1.14, "over"],
    [crouches + 0.1, 1],
  ],
  beak: [
    [lands + 0.58, 0],
    [lands + 0.66, 0.5, "out"],
    [crouches, 0],
  ],
  headRoll: [
    [lands + 0.56, 0],
    [lands + 0.7, 9, "over"],
    [crouches, 0],
  ],
};

export const feastPose = (time: number): TPose => {
  const arrival = poseOf("land", time - lands + 0.42);
  const pose = time < crouches ? arrival : between(arrival, { ...STAND }, ramp(time, crouches, crouches + 0.08));
  const lines = time < crouches ? LOOKS : LINES;
  for (const [name, keys] of Object.entries(lines) as [keyof TPose, TKey[]][])
    if (time >= keys[0][0] || time >= crouches) pose[name] = along(keys, time);
  if (time >= crouches) {
    pose.wingR = pose.wingL;
    // It holds so much back that it trembles
    const tremble = ramp(time, crouches + 0.2, jumps) * (time < jumps ? 1 : 0);
    pose.x += Math.sin(time * 95) * 0.028 * tremble;
    pose.flash = along(
      [
        [unfolds - 0.2, 0],
        [unfolds - 0.01, 0.85, "in"],
        [unfolds + 0.05, 0.85],
        [unfolds + 0.26, 0],
      ],
      time
    );
  }
  const calm = ramp(time, unfolds + 0.7, unfolds + 1.5);
  if (calm) {
    const beat = Math.sin((time - unfolds) * 2.6);
    pose.y += beat * 0.06 * calm;
    pose.wingL += -beat * 9 * calm;
    pose.wingR = pose.wingL;
    pose.fan += beat * 0.05 * calm;
    pose.headRoll += Math.sin((time - unfolds) * 1.3) * 5 * calm;
    pose.eyes = (time - unfolds) % 3.1 > 2.98 ? 0 : 1;
  }
  return pose;
};

const disc = (context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) => {
  context.beginPath();
  context.arc(x, y, Math.max(radius, 0), 0, 2 * Math.PI);
  context.fillStyle = color;
  context.fill();
};

/** A paper plane from two sides, which tumbles */
const planePiece = (
  context: CanvasRenderingContext2D,
  place: { x: number; y: number; turn: number; tip: number; size: number },
  [light, shade]: string[]
) => {
  const { x, y, turn, tip, size } = place;
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.scale(1, Math.cos(tip));
  for (const [color, side] of [
    [light, -1],
    [shade, 1],
  ] as const) {
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size * 0.8, side * size * 0.62);
    context.lineTo(-size * 0.42, 0);
    context.closePath();
    context.fillStyle = color;
    context.fill();
  }
  context.restore();
};
const COLORS = [
  ["#ffd968", "#ffb31a"],
  ["#ffffff", "#d3cbff"],
  ["#a99bf5", "#8371ea"],
  ["#7fdc92", "#46ab5c"],
  ["#ffa75e", "#f57a1f"],
];

const PIECES = 90;
/** Most of the pieces fall behind Plix. */
const isBehind = (index: number) => index % 3 !== 0;
const SPARKS = 26;

export function drawFeast(context: CanvasRenderingContext2D, scene: TFeastScene, time: number) {
  const { width, height, streak, from, surface, grey, font } = scene;
  // In the end it makes room for the words under it
  const room = along(
    [
      [unfolds, 0],
      [unfolds + 0.7, 1],
    ],
    time
  );
  const unit = Math.min(height * 0.145, width * 0.2, 150) * (1 - room * 0.1);
  const x = width / 2;
  const ground = height * (0.52 - room * 0.09);
  const reach = Math.hypot(width, height);
  const isOpen = time >= unfolds;

  // What is behind
  if (!isOpen) {
    const spread = easeOut(ramp(time, 0, BEATS.covered));
    disc(context, from.x, from.y, reach * spread * 1.02, surface);
  } else {
    context.fillStyle = surface;
    context.fillRect(0, 0, width, height);
  }

  const pose = feastPose(time);
  const heart = { x: x + pose.x * unit, y: ground - (pose.y + 1.05) * unit };

  // The unfolding goes over the page in three rings
  if (isOpen) {
    const center = { x, y: ground - 2 * unit };
    for (const [late, color] of [
      [0, GOLD],
      [0.07, "#7c6bf0"],
      [0.14, VIOLET],
    ] as const)
      disc(context, center.x, center.y, reach * easeOut(ramp(time, unfolds + late, unfolds + late + 0.5)), color);
    const light = ramp(time, unfolds + 0.24, unfolds + 0.9);
    if (light) {
      context.save();
      context.beginPath();
      context.arc(center.x, center.y, reach * easeOut(light), 0, 2 * Math.PI);
      context.clip();
      const turn = (time - unfolds) * 0.11;
      context.fillStyle = RAY;
      for (let index = 0; index < 12; index += 1) {
        const angle = turn + (index / 12) * 2 * Math.PI;
        context.beginPath();
        context.moveTo(center.x, center.y);
        context.lineTo(center.x + Math.cos(angle) * reach, center.y + Math.sin(angle) * reach);
        context.lineTo(center.x + Math.cos(angle + 0.25) * reach, center.y + Math.sin(angle + 0.25) * reach);
        context.fill();
      }
      const shade = context.createLinearGradient(0, height * 0.45, 0, height);
      shade.addColorStop(0, "rgb(43 29 128 / 0)");
      shade.addColorStop(1, DEEP);
      context.fillStyle = shade;
      context.fillRect(0, 0, width, height);
      context.restore();
    }
    // A ring that runs ahead
    const ring = ramp(time, unfolds + 0.04, unfolds + 0.75);
    if (ring < 1) {
      context.beginPath();
      context.arc(center.x, center.y, unit * (1 + easeOut(ring) * 5), 0, 2 * Math.PI);
      context.lineWidth = unit * 0.34 * (1 - ring) ** 1.5;
      context.strokeStyle = "#ffe9a8";
      context.stroke();
    }
  }

  // --- The number, which Plix lands on --------------------------------------------------------------------------
  const size = unit * 1.5;
  const numberIn = along(
    [
      [0.3, 0],
      [0.62, 1, "over"],
    ],
    time
  );
  const hit = along(
    [
      [lands, 0],
      [lands + 0.07, 1, "out"],
      [lands + 0.75, 0, "soft"],
    ],
    time
  );
  const press = along(
    [
      [crouches, 0],
      [crouches + 0.26, 0.55, "out"],
      [jumps, 0.7],
      [jumps + 0.08, -0.5, "out"],
      [jumps + 0.6, 0, "soft"],
    ],
    time
  );
  const grown = along(
    [
      [unfolds, 1],
      [unfolds + 0.12, 0.7, "out"],
      [unfolds + 0.55, 1.12, "over"],
    ],
    time
  );
  const flat = 1 - hit * 0.26 - press * 0.14;
  const numberTop = ground + unit * 0.06;
  const line = numberTop + size * 0.76;
  if (numberIn > 0) {
    context.save();
    context.translate(x, line);
    context.scale((numberIn * grown) / Math.sqrt(flat), numberIn * grown * flat);
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.font = `800 ${size}px ${font}`;
    context.fontKerning = "none";
    const roll = along(
      [
        [lands + 0.02, 0],
        [lands + 0.42, 1, "over"],
      ],
      time
    );
    const ink = isOpen ? "#ffffff" : FLAME;
    const [old, next] = [String(Math.max(streak - 1, 0)), String(streak)];
    // Only the digits that change turn over. A number that gets longer does so as a whole.
    const parts = old.length === next.length ? [...next] : [next];
    const widths = parts.map((part) => context.measureText(part).width);
    let left = -widths.reduce((sum, value) => sum + value, 0) / 2;
    for (const [index, part] of parts.entries()) {
      const before = parts.length === 1 ? old : old[index];
      const middle = left + widths[index] / 2;
      left += widths[index];
      if (before === part || time > lands + 0.42) {
        context.fillStyle = roll > 0 ? ink : grey;
        context.fillText(part, middle, 0);
        continue;
      }
      context.save();
      context.beginPath();
      context.rect(middle - size * 2, -size * 0.86, size * 4, size * 1.02);
      context.clip();
      context.fillStyle = grey;
      context.fillText(before, middle, roll * size * 1.05);
      context.fillStyle = FLAME;
      context.fillText(part, middle, (roll - 1) * size * 1.05);
      context.restore();
    }
    context.restore();

    context.globalAlpha = Math.min(numberIn, 1);
    context.fillStyle = isOpen ? "#ffffff" : roll > 0.5 ? FLAME : grey;
    context.textAlign = "center";
    context.font = `700 ${size * (0.25 - room * 0.06)}px ${font}`;
    context.fillText("day streak", x, line + size * (0.36 - room * 0.06));
    context.globalAlpha = 1;
  }

  // --- Around Plix ----------------------------------------------------------------------------------------------
  // Dust where it lands, and again where it jumps off
  for (const start of [lands, jumps + 0.02]) {
    const at = ramp(time, start, start + 0.42);
    if (!at || at === 1) continue;
    for (const half of [-1, 1])
      for (let index = 0; index < 4; index += 1) {
        const way = unit * (0.75 + easeOut(at) * (0.7 + index * 0.24));
        disc(
          context,
          x + half * way,
          ground - unit * (0.04 + index * 0.12 * at),
          unit * (0.15 - index * 0.026) * (1 - at),
          isOpen ? "#fff" : "#c9bfff"
        );
      }
  }
  // Paper is drawn to it while it winds up and spins
  const pull = ramp(time, crouches + 0.1, unfolds);
  if (pull && !isOpen)
    for (let index = 0; index < SPARKS; index += 1) {
      const own = ramp(time, crouches + 0.1 + chance(index, 3) * 0.72, crouches + 0.55 + chance(index, 3) * 0.72);
      if (!own || own === 1) continue;
      const angle = chance(index) * 2 * Math.PI + own * 1.5;
      const far = unit * (1.5 + chance(index, 1) * 1.9) * (1 - own ** 2) + unit * 0.3;
      planePiece(
        context,
        {
          x: heart.x + Math.cos(angle) * far,
          y: heart.y + Math.sin(angle) * far,
          turn: angle + Math.PI * 0.75,
          tip: own * 4,
          size: unit * 0.16 * Math.sin(own * Math.PI),
        },
        COLORS[index % COLORS.length]
      );
    }
  // Lines of speed around the spin
  const whirl = ramp(time, jumps + 0.1, unfolds - 0.06);
  if (whirl && whirl < 1)
    for (let index = 0; index < 5; index += 1) {
      const start = time * 17 + index * 1.9;
      context.beginPath();
      context.ellipse(
        heart.x,
        heart.y + (index - 2) * unit * 0.42,
        unit * (1.16 - Math.abs(index - 2) * 0.1),
        unit * 0.24,
        0,
        start,
        start + 1.5
      );
      context.lineWidth = unit * 0.05 * Math.sin(whirl * Math.PI);
      context.strokeStyle = pose.gold > 0.4 ? GOLD : "#a99bf5";
      context.stroke();
    }

  // Its shadow on the number
  if (time > lands - 0.3 && !isOpen) {
    const near = 1 - Math.min(pose.y / 1.4, 1);
    context.beginPath();
    context.ellipse(x, ground + unit * 0.02, unit * 0.62 * near, unit * 0.07 * near, 0, 0, 2 * Math.PI);
    context.fillStyle = "rgb(29 20 66 / 0.16)";
    context.fill();
  }

  const fallout = (behind: boolean) => {
    if (!isOpen) return;
    const since = time - unfolds;
    for (let index = 0; index < PIECES; index += 1) {
      if (isBehind(index) !== behind) continue;
      const angle = chance(index) * 2 * Math.PI;
      const speed = (0.35 + chance(index, 1) * 0.85) * Math.max(width, height) * 0.62;
      // Thrown out, held by the air, then floating down from side to side
      const thrown = (1 - Math.exp(-3.6 * since)) * speed;
      const sway = Math.sin(since * (1.3 + chance(index, 4)) + index) * unit * 0.3 * Math.min(since, 1);
      const px = x + Math.cos(angle) * thrown + sway;
      const py =
        ground - unit * 2 + Math.sin(angle) * thrown * 0.8 + since ** 1.35 * unit * (0.3 + chance(index, 2) * 0.34);
      if (py > height + 30) continue;
      planePiece(
        context,
        {
          x: px,
          y: py,
          turn: angle + since * (chance(index, 5) - 0.5) * 3.4,
          tip: since * (1.6 + chance(index, 6) * 2.4) + index,
          size: unit * (0.1 + chance(index, 7) * 0.12) * Math.min(since * 7, 1),
        },
        COLORS[index % COLORS.length]
      );
    }
  };
  fallout(true);

  context.save();
  context.translate(x, ground);
  paintShapes(context, drawPlix(pose, unit));
  context.restore();
  fallout(false);
}
