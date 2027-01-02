/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { STAND } from "./model";
import type { TPose } from "./model";

/** How a value gets to a key from the one before it */
const EASES = {
  line: (at: number) => at,
  /** Slow, then fast: a fall, or a crouch that lets go */
  in: (at: number) => at * at * at,
  /** Fast, then slow: a jump, or a wing that is thrown out */
  out: (at: number) => 1 - (1 - at) ** 3,
  both: (at: number) => (at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2),
  /** Past the key and back */
  over: (at: number) => 1 + 2.9 * (at - 1) ** 3 + 1.9 * (at - 1) ** 2,
  /** Past the key a few times, as something that is soft */
  soft: (at: number) => (at >= 1 ? 1 : 1 - Math.exp(-5.5 * at) * Math.cos(at * 13)),
} as const;
export type TEase = keyof typeof EASES;
export type TKey = [at: number, value: number, ease?: TEase];

/** The value of a line of keys at a time in seconds. Without an ease it leaves and arrives slowly. */
export const along = (keys: TKey[], time: number) => {
  if (time <= keys[0][0]) return keys[0][1];
  for (let index = 1; index < keys.length; index += 1) {
    const [end, value, ease = "both"] = keys[index];
    if (time > end) continue;
    const [start, from] = keys[index - 1];
    return from + (value - from) * EASES[ease]((time - start) / (end - start));
  }
  return keys[keys.length - 1][1];
};

type TTracks = Partial<Record<keyof TPose, TKey[]>>;
export type TClip = {
  /** In seconds. After it Plix goes back to what it did. */
  length: number;
  isLoop?: boolean;
  /** What is shown to people who prefer reduced motion */
  still: number;
  at: (time: number) => Partial<TPose>;
};

const tracks = (length: number, still: number, lines: TTracks): TClip => ({
  length,
  still,
  at: (time) =>
    Object.fromEntries(
      Object.entries(lines).map(([name, keys]) => [name, along(keys as TKey[], time)])
    ) as Partial<TPose>,
});

const wave = (time: number, seconds: number, shift = 0) => Math.sin((time / seconds + shift) * 2 * Math.PI);
/** 1 for the moment of a blink, which comes at these times of a round */
const blink = (time: number, times: number[]) => Math.max(0, ...times.map((at) => 1 - Math.abs(time - at) / 0.085));

/** Standing is never still: it breathes, blinks, and looks at something now and then. */
const idle: TClip = {
  length: 9,
  isLoop: true,
  still: 0.5,
  at: (time) => {
    const headYaw = along(
      [
        [1.6, 0],
        [1.85, -24, "out"],
        [3, -24],
        [3.2, 18, "out"],
        [4.3, 18],
        [4.6, 0, "out"],
      ],
      time
    );
    const tilt = along(
      [
        [5.6, 0],
        [5.9, 13, "over"],
        [7, 13],
        [7.35, 0],
      ],
      time
    );
    const breath = wave(time, 3);
    const hop = along(
      [
        [7.6, 0],
        [7.75, 1],
        [7.86, -1.1, "out"],
        [8.1, 0, "in"],
        [8.2, 0.6, "out"],
        [8.5, 0, "soft"],
      ],
      time
    );
    return {
      stretch: 1 + breath * 0.016 - Math.max(hop, 0) * 0.1 - Math.min(hop, 0) * 0.06,
      y: Math.max(-hop, 0) * 0.13,
      crouch: Math.max(hop, 0) * 0.06,
      headYaw,
      lookX: headYaw / 26,
      headRoll: tilt + wave(time, 4.5) * 1.5,
      headPitch: wave(time, 3, 0.2) * 1.5,
      headUp: breath * 0.012,
      wingL: 3 + wave(time, 3, 0.1) * 3 + Math.max(-hop, 0) * 34,
      wingR: 3 + wave(time, 3, 0.1) * 3 + Math.max(-hop, 0) * 34,
      eyes: 1 - blink(time, [1.66, 3.1, 4.4, 4.62, 7]),
      crest: wave(time, 3, 0.35) * 3,
    };
  },
};

/** Down, up with everything thrown open, and a soft landing */
const cheer = tracks(1.45, 0.5, {
  crouch: [
    [0, 0],
    [0.2, 0.2, "out"],
    [0.27, 0.2],
    [0.34, 0, "in"],
    [0.72, 0],
    [0.8, 0.2, "out"],
    [1.25, 0, "soft"],
  ],
  stretch: [
    [0, 1],
    [0.2, 0.8, "out"],
    [0.27, 0.79],
    [0.37, 1.24, "out"],
    [0.56, 1.02],
    [0.7, 1.12, "in"],
    [0.8, 0.76, "out"],
    [1.35, 1, "soft"],
  ],
  y: [
    [0.3, 0],
    [0.53, 0.78, "out"],
    [0.58, 0.78],
    [0.73, 0, "in"],
  ],
  hang: [
    [0.3, 0],
    [0.42, 1, "out"],
    [0.64, 1],
    [0.73, 0],
  ],
  wingL: [
    [0, 4],
    [0.2, 46, "out"],
    [0.28, 40],
    [0.44, 134, "out"],
    [0.6, 104],
    [0.74, 128],
    [0.86, 40, "out"],
    [1.3, 4, "soft"],
  ],
  wingR: [
    [0, 4],
    [0.22, 46, "out"],
    [0.3, 40],
    [0.47, 134, "out"],
    [0.62, 104],
    [0.76, 128],
    [0.89, 40, "out"],
    [1.33, 4, "soft"],
  ],
  sweep: [
    [0, 0],
    [0.2, -42, "out"],
    [0.34, 0],
  ],
  fan: [
    [0.2, 0.25],
    [0.44, 0.95, "over"],
    [0.8, 0.8],
    [1.2, 0.25],
  ],
  headPitch: [
    [0, 0],
    [0.2, 13, "out"],
    [0.42, -13, "out"],
    [0.7, -4],
    [0.82, 12, "out"],
    [1.3, 0, "soft"],
  ],
  brow: [
    [0, 0],
    [0.18, 0.35, "out"],
    [0.3, 0.35],
    [0.34, 0],
  ],
  eyes: [
    [0, 1],
    [0.18, 0.74],
    [0.32, 0.74],
    [0.36, 1],
  ],
  smile: [
    [0.3, 0],
    [0.4, 1, "out"],
    [1.08, 1],
    [1.2, 0],
  ],
  beak: [
    [0.28, 0],
    [0.4, 1, "out"],
    [0.95, 0.9],
    [1.15, 0],
  ],
  crest: [
    [0, 0],
    [0.24, 10],
    [0.4, -16],
    [0.72, 14],
    [0.84, -20, "out"],
    [1.45, 0, "soft"],
  ],
  tail: [
    [0.2, 0],
    [0.45, -30],
    [0.8, 18],
    [1.3, 0, "soft"],
  ],
  tailFan: [
    [0.2, 0.3],
    [0.45, 1, "out"],
    [1, 0.3],
  ],
});

/** Winds up against the turn, then two turns in the air */
const spin = tracks(1.7, 0.1, {
  yaw: [
    [0, 0],
    [0.26, -48, "out"],
    [0.34, -50],
    [0.98, 720, "out"],
    [1.7, 720],
  ],
  crouch: [
    [0, 0],
    [0.26, 0.2, "out"],
    [0.34, 0.2],
    [0.42, 0, "in"],
    [0.9, 0],
    [0.98, 0.17, "out"],
    [1.45, 0, "soft"],
  ],
  stretch: [
    [0, 1],
    [0.26, 0.82, "out"],
    [0.34, 0.8],
    [0.46, 1.24, "out"],
    [0.84, 1.1],
    [0.98, 0.77, "out"],
    [1.5, 1, "soft"],
  ],
  y: [
    [0.38, 0],
    [0.62, 0.66, "out"],
    [0.68, 0.66],
    [0.9, 0, "in"],
  ],
  hang: [
    [0.38, 0],
    [0.5, 1],
    [0.78, 1],
    [0.9, 0],
  ],
  wingL: [
    [0, 4],
    [0.26, 64, "out"],
    [0.36, 64],
    [0.48, 18],
    [0.8, 20],
    [0.94, 116, "out"],
    [1.14, 112],
    [1.5, 4],
  ],
  wingR: [
    [0, 4],
    [0.26, 64, "out"],
    [0.36, 64],
    [0.48, 18],
    [0.8, 20],
    [0.96, 116, "out"],
    [1.18, 112],
    [1.54, 4],
  ],
  fan: [
    [0, 0.25],
    [0.3, 0.7],
    [0.5, 0.1],
    [0.84, 0.1],
    [0.98, 0.9, "over"],
    [1.5, 0.25],
  ],
  roll: [
    [0.4, 0],
    [0.6, -7],
    [0.9, 0],
  ],
  headPitch: [
    [0, 0],
    [0.26, 10],
    [0.5, -6],
    [0.98, 12, "out"],
    [1.4, 0, "soft"],
  ],
  smile: [
    [0.36, 0],
    [0.48, 1],
    [1.36, 1],
    [1.48, 0],
  ],
  beak: [
    [0.9, 0],
    [0.98, 0.9, "out"],
    [1.3, 0.8],
    [1.45, 0],
  ],
  crest: [
    [0.3, 0],
    [0.6, 26],
    [0.94, 20],
    [1.04, -22, "out"],
    [1.6, 0, "soft"],
  ],
  tailFan: [
    [0.3, 0.3],
    [0.6, 1],
    [1.3, 0.3],
  ],
});

/** From one foot to the other, on the beat */
const dance: TClip = {
  length: 2.6,
  still: 0.33,
  at: (time) => {
    const beat = 0.325;
    const side = Math.sin((time / beat / 2) * Math.PI);
    const down = Math.abs(Math.cos((time / beat / 2) * Math.PI)) ** 1.6;
    const on = along(
      [
        [0, 0],
        [0.15, 1, "out"],
        [2.35, 1],
        [2.6, 0],
      ],
      time
    );
    return {
      roll: side * 13 * on,
      x: side * 0.12 * on,
      crouch: down * 0.12 * on,
      stretch: 1 - down * 0.1 * on + (1 - down) * 0.05 * on,
      headRoll: -side * 17 * on,
      headYaw: side * 16 * on,
      wingL: 4 + (54 + side * 62) * on,
      wingR: 4 + (54 - side * 62) * on,
      fan: 0.25 + 0.5 * on,
      smile: along(
        [
          [0, 0],
          [0.12, 1],
          [2.4, 1],
          [2.52, 0],
        ],
        time
      ),
      beak: 0.55 * on,
      crest: -side * 16 * on,
      tail: side * 10 * on,
    };
  },
};

const hello = tracks(2, 0.7, {
  wingR: [
    [0, 4],
    [0.14, -6, "out"],
    [0.42, 128, "over"],
    [0.58, 92],
    [0.74, 128],
    [0.9, 92],
    [1.06, 128],
    [1.22, 94],
    [1.36, 120],
    [1.7, 4, "both"],
  ],
  fan: [
    [0.1, 0.25],
    [0.4, 0.75, "over"],
    [1.4, 0.75],
    [1.7, 0.25],
  ],
  roll: [
    [0, 0],
    [0.14, 4],
    [0.45, -7, "over"],
    [1.4, -6],
    [1.75, 0, "soft"],
  ],
  headRoll: [
    [0.05, 0],
    [0.5, 13, "over"],
    [1.4, 12],
    [1.8, 0],
  ],
  stretch: [
    [0, 1],
    [0.14, 0.93],
    [0.4, 1.05, "out"],
    [0.8, 1],
  ],
  smile: [
    [0.2, 0],
    [0.34, 0.45, "out"],
    [1.5, 0.45],
    [1.7, 0],
  ],
  beak: [
    [0.28, 0],
    [0.42, 0.8, "out"],
    [1.1, 0.6],
    [1.35, 0],
  ],
  crest: [
    [0.1, 0],
    [0.45, -12, "over"],
    [1.5, 0],
  ],
});

/** A start: everything goes up and comes back slowly */
const startle = tracks(1.3, 0.2, {
  y: [
    [0, 0],
    [0.13, 0.32, "out"],
    [0.3, 0, "in"],
  ],
  stretch: [
    [0, 1],
    [0.1, 1.22, "out"],
    [0.3, 1.05],
    [0.36, 0.84, "out"],
    [0.9, 1, "soft"],
  ],
  wingL: [
    [0, 4],
    [0.12, 106, "out"],
    [0.5, 84],
    [0.95, 4],
  ],
  wingR: [
    [0, 4],
    [0.12, 106, "out"],
    [0.5, 84],
    [0.95, 4],
  ],
  fan: [
    [0, 0.25],
    [0.12, 1.1, "out"],
    [0.6, 0.9],
    [0.95, 0.25],
  ],
  pupil: [
    [0, 1],
    [0.1, 0.6, "out"],
    [0.6, 0.6],
    [0.8, 1.12, "over"],
    [1.3, 1],
  ],
  eyes: [
    [0.62, 1],
    [0.7, 0],
    [0.78, 1],
  ],
  brow: [
    [0, 0],
    [0.1, -0.22],
    [0.6, -0.2],
    [0.8, 0],
  ],
  beak: [
    [0, 0],
    [0.1, 0.85, "out"],
    [0.5, 0.6],
    [0.7, 0],
  ],
  crestFan: [
    [0, 1],
    [0.12, 1.7, "out"],
    [0.6, 1.5],
    [1, 1],
  ],
});

/** Asleep: the head sinks, and comes up with a start now and then */
const sleep: TClip = {
  length: 8,
  isLoop: true,
  still: 1,
  at: (time) => {
    const breath = wave(time, 4);
    const nod = along(
      [
        [4.4, 0],
        [5.9, 1, "in"],
        [6.05, -0.5, "out"],
        [6.7, 0],
      ],
      time
    );
    return {
      stretch: 0.95 + breath * 0.03,
      crouch: 0.15,
      headPitch: 13 + breath * 2.5 + nod * 15,
      headRoll: 8 + nod * 5,
      eyes: along(
        [
          [6, 0],
          [6.08, 0.45, "out"],
          [6.5, 0.4],
          [6.9, 0],
        ],
        time
      ),
      wingL: 5 + breath * 3,
      wingR: 5 + breath * 3,
      crest: 12 + breath * 4 - nod * 12,
      beak: Math.max(breath, 0) * 0.2,
    };
  },
};

const fly: TClip = {
  length: 0.42,
  isLoop: true,
  still: 0,
  at: (time) => {
    const beat = wave(time, 0.42);
    const late = wave(time, 0.42, -0.14);
    return {
      yaw: 52,
      pitch: 16,
      hang: 1,
      wingL: 92 + beat * 62,
      wingR: 92 + beat * 62,
      fan: 0.85 - late * 0.2,
      span: 1.25,
      y: 0.3 - late * 0.09,
      stretch: 1.03 + late * 0.05,
      headPitch: -12 - late * 4,
      crest: -24 + late * 6,
      tail: 22 + late * 10,
      tailFan: 0.9,
      smile: 0.4,
      beak: 0.35,
    };
  },
};

/** Comes up behind an edge: first the crest and the eyes, left, right, then all of the head */
const peek: TClip = {
  length: 7,
  isLoop: true,
  still: 3,
  at: (time) => ({
    y:
      along(
        [
          [0, -0.9],
          [0.5, 0, "over"],
          [6.4, 0],
          [6.62, -0.9, "in"],
          [7, -0.9],
        ],
        time
      ) +
      wave(time, 3) * 0.012,
    headYaw: along(
      [
        [0.8, 0],
        [1.05, -24, "out"],
        [1.9, -24],
        [2.15, 24, "out"],
        [3, 24],
        [3.3, 0, "out"],
      ],
      time
    ),
    lookX: along(
      [
        [0.75, 0],
        [0.9, -1, "out"],
        [1.9, -1],
        [2, 1, "out"],
        [3, 1],
        [3.2, 0],
      ],
      time
    ),
    headRoll: along(
      [
        [3.6, 0],
        [3.9, 12, "over"],
        [5.4, 12],
        [5.7, 0],
      ],
      time
    ),
    smile: along(
      [
        [3.6, 0],
        [3.8, 0.4],
        [5.4, 0.4],
        [5.6, 0],
      ],
      time
    ),
    eyes: 1 - blink(time, [0.95, 2.05, 3.25, 5.5]),
    crest: along(
      [
        [0, 20],
        [0.3, 16],
        [0.55, -14, "out"],
        [1.4, 0, "soft"],
      ],
      time
    ),
  }),
};

/** Shoots up from below, hangs for a moment, and lands on the edge */
const popUp = tracks(1.5, 1, {
  y: [
    [0, -2.6],
    [0.34, 0.5, "out"],
    [0.42, 0.5],
    [0.58, 0, "in"],
  ],
  stretch: [
    [0, 1.3],
    [0.3, 1.18],
    [0.42, 1],
    [0.56, 1.1],
    [0.64, 0.76, "out"],
    [1.2, 1, "soft"],
  ],
  crouch: [
    [0.56, 0],
    [0.64, 0.18, "out"],
    [1.05, 0, "soft"],
  ],
  hang: [
    [0, 1],
    [0.46, 1],
    [0.58, 0],
  ],
  wingL: [
    [0, 0],
    [0.16, 6],
    [0.38, 150, "over"],
    [0.56, 140],
    [0.74, 52, "out"],
    [1.25, 4, "soft"],
  ],
  wingR: [
    [0, 0],
    [0.16, 6],
    [0.41, 150, "over"],
    [0.58, 140],
    [0.77, 52, "out"],
    [1.28, 4, "soft"],
  ],
  fan: [
    [0.1, 0.1],
    [0.4, 0.95, "over"],
    [0.9, 0.7],
    [1.3, 0.25],
  ],
  smile: [
    [0, 0.3],
    [0.3, 1],
    [1.16, 1],
    [1.28, 0.3],
  ],
  beak: [
    [0.1, 0.2],
    [0.34, 1, "out"],
    [0.95, 0.8],
    [1.2, 0.2],
  ],
  crest: [
    [0, 30],
    [0.34, -14],
    [0.56, 16],
    [0.68, -22, "out"],
    [1.4, 0, "soft"],
  ],
  headPitch: [
    [0, 8],
    [0.34, -12],
    [0.64, 10, "out"],
    [1.2, 0, "soft"],
  ],
});

/** Falls from above into a deep landing */
const land = tracks(1.5, 1.4, {
  y: [
    [0, 5],
    [0.42, 0, "in"],
  ],
  stretch: [
    [0, 1.16],
    [0.4, 1.3, "in"],
    [0.5, 0.64, "out"],
    [1.25, 1, "soft"],
  ],
  crouch: [
    [0.4, 0],
    [0.5, 0.24, "out"],
    [1.05, 0, "soft"],
  ],
  hang: [
    [0, 1],
    [0.34, 1],
    [0.42, 0],
  ],
  wingL: [
    [0, 130],
    [0.4, 150],
    [0.52, 62, "out"],
    [1.1, 4, "soft"],
  ],
  wingR: [
    [0, 130],
    [0.4, 150],
    [0.55, 62, "out"],
    [1.13, 4, "soft"],
  ],
  fan: [
    [0, 0.8],
    [0.5, 1],
    [1, 0.25],
  ],
  eyes: [
    [0.38, 1],
    [0.46, 0],
    [0.74, 0],
    [0.84, 1],
  ],
  headPitch: [
    [0, 14],
    [0.4, 14],
    [0.52, 20, "out"],
    [1.1, 0, "soft"],
  ],
  crest: [
    [0, 30],
    [0.42, 34],
    [0.56, -26, "out"],
    [1.4, 0, "soft"],
  ],
});

/** Pecks twice at what lies in front of its feet */
const peck = tracks(1.1, 0.2, {
  pitch: [
    [0, 0],
    [0.14, -7, "out"],
    [0.27, 34, "in"],
    [0.4, 10, "out"],
    [0.52, 34, "in"],
    [0.66, 30],
    [0.9, 0, "over"],
  ],
  headPitch: [
    [0, 0],
    [0.14, -10],
    [0.27, 32, "in"],
    [0.4, 12, "out"],
    [0.52, 32, "in"],
    [0.95, 0, "over"],
  ],
  crouch: [
    [0, 0],
    [0.27, 0.13],
    [0.4, 0.07],
    [0.52, 0.13],
    [0.9, 0],
  ],
  wingL: [
    [0, 4],
    [0.27, 36],
    [0.6, 32],
    [0.9, 4],
  ],
  wingR: [
    [0, 4],
    [0.27, 36],
    [0.6, 32],
    [0.9, 4],
  ],
  sweep: [
    [0, 0],
    [0.27, -36],
    [0.9, 0],
  ],
  tail: [
    [0, 0],
    [0.27, 32],
    [0.4, 14],
    [0.52, 32],
    [0.9, 0],
  ],
  eyes: [
    [0.2, 1],
    [0.27, 0],
    [0.56, 0],
    [0.66, 1],
  ],
  crest: [
    [0, 0],
    [0.3, -18, "out"],
    [0.42, 12],
    [0.56, -18, "out"],
    [1.1, 0, "soft"],
  ],
});

export const CLIPS = { idle, cheer, spin, dance, hello, startle, sleep, fly, peek, popUp, land, peck };
export type TClipName = keyof typeof CLIPS;

export const poseOf = (name: TClipName, time: number): TPose => {
  const clip = CLIPS[name];
  return { ...STAND, ...clip.at(clip.isLoop ? time % clip.length : Math.min(time, clip.length)) };
};

/** Between two poses, so that one clip flows into the next. Whole turns that it made before do not count. */
export const between = (before: TPose, to: TPose, share: number): TPose => {
  const from = { ...before, yaw: before.yaw - Math.round((before.yaw - to.yaw) / 360) * 360 };
  const pose = { ...to };
  for (const name of Object.keys(pose) as (keyof TPose)[]) pose[name] = from[name] + (to[name] - from[name]) * share;
  return pose;
};
