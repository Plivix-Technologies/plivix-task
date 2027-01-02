/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { sortBy } from "lodash-es";

/**
 * Plix in three dimensions: a bird folded from paper, described by points. `drawPlix` turns a pose into flat shapes, in
 * the order in which to paint them, so the same bird goes into a canvas and into an SVG and is sharp at every size.
 *
 * One unit is about half the height of Plix. x goes to the right, y goes up from the ground and z comes to the viewer.
 */

type TVec = [x: number, y: number, z: number];
type TRgb = TVec;
/** `line`: a stroke of this width and not a surface */
export type TShape = { points: [x: number, y: number][]; fill: string; line?: number };

const TURN = Math.PI / 180;

/** Everything about Plix that can move. Angles are in degrees. */
export const STAND = {
  x: 0,
  /** Height of the feet over the ground */
  y: 0,
  size: 1,
  /** Turn to the side: 90 looks to the right, 180 away */
  yaw: 0,
  /** Nod of the whole bird, and its lean to the side */
  pitch: 0,
  roll: 0,
  /** Over 1 is long and thin, under 1 flat and wide. The volume stays. */
  stretch: 1,
  /** How far the body goes down between the legs */
  crouch: 0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  headUp: 0,
  /** Each wing from its rest at the side (0) to straight out (90) and up (150) */
  wingL: 0,
  wingR: 0,
  /** How far the feathers of a wing stand apart, and how long they are */
  fan: 0.25,
  span: 1,
  /** Wings to the front or to the back */
  sweep: 0,
  crest: 0,
  crestFan: 1,
  tail: 0,
  tailFan: 0.3,
  tailSpan: 1,
  /** Opening of the eyes. Under 0.12 they are a line. */
  eyes: 1,
  /** 1 pulls the lower lids up, as in a smile. Closed eyes are arcs then. */
  smile: 0,
  /** The upper lids: over 0 they fall to the middle (resolute), under 0 to the sides (sad) */
  brow: 0,
  lookX: 0,
  lookY: 0,
  pupil: 1,
  beak: 0,
  /** Legs hang in the air instead of reaching the ground */
  hang: 0,
  /** From violet paper (0) to gold (1) */
  gold: 0,
  flash: 0,
  crown: 0,
  legs: 1,
};
export type TPose = typeof STAND;

// --- Paper ---------------------------------------------------------------------------------------------------------

const rgb = (hex: string): TRgb => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as TRgb;
const mix = (one: number, other: number, share: number) => one + (other - one) * share;
const blend = (one: TRgb, other: TRgb, share: number): TRgb => [
  mix(one[0], other[0], share),
  mix(one[1], other[1], share),
  mix(one[2], other[2], share),
];
const css = (color: TRgb) => `rgb(${color.map((value) => Math.round(value)).join(" ")})`;

/** From the side in the shade to the side in the light */
const PAPERS = {
  violet: ["#3a2a9c", "#5340c8", "#6f5cea", "#8d7cff", "#c3b8ff"],
  green: ["#1d6b34", "#2e8d49", "#45ab5f", "#6bcb82", "#b5efbf"],
  orange: ["#a8410a", "#d8620f", "#f58220", "#ffa64d", "#ffd7a3"],
  gold: ["#b44d00", "#e87c00", "#ffa310", "#ffc93c", "#fff0a6"],
  cream: ["#d8bd94", "#efdcb8", "#fdf1d8", "#fff8ea", "#ffffff"],
  creamGold: ["#e8a23a", "#ffcf66", "#ffe69a", "#fff3c9", "#ffffff"],
  beak: ["#c95f00", "#ee8200", "#ff9d14", "#ffb638", "#ffd980"],
} as const;
export type TPaper = "violet" | "green" | "orange";
type TRamp = TRgb[];
const RAMPS = Object.fromEntries(Object.entries(PAPERS).map(([name, tones]) => [name, tones.map(rgb)])) as Record<
  keyof typeof PAPERS,
  TRamp
>;
/** Violet paper glows pink on its way to gold, or it would turn grey in between. */
const GLOW = ["#8f1f86", "#cf3ba6", "#f65fae", "#ff93bb", "#ffd9e0"].map(rgb);
const INK = rgb("#1d1442");
const WHITE: TRgb = [255, 255, 255];

const toneOf = (ramp: TRamp, light: number): TRgb => {
  const at = Math.min(Math.max(light, 0), 0.9999) * (ramp.length - 1);
  return blend(ramp[Math.floor(at)], ramp[Math.floor(at) + 1], at % 1);
};

// --- Space ---------------------------------------------------------------------------------------------------------

const sub = (a: TVec, b: TVec): TVec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: TVec, b: TVec): TVec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: TVec): TVec => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};
const LIGHT = unit([-0.5, 0.78, 0.62]);

type TMove = (point: TVec) => TVec;

/** Turns around the origin: first the lean to the side, then the nod, then the turn. */
const turning = (yaw: number, pitch: number, roll: number): TMove => {
  const [sy, cy, sp, cp, sr, cr] = [yaw, pitch, roll].flatMap((angle) => [
    Math.sin(angle * TURN),
    Math.cos(angle * TURN),
  ]);
  return ([x, y, z]) => {
    const x1 = x * cr + y * sr;
    const y1 = -x * sr + y * cr;
    const y2 = y1 * cp - z * sp;
    const z2 = y1 * sp + z * cp;
    return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
  };
};

// --- Parts ---------------------------------------------------------------------------------------------------------

type TRing = { y: number; x: number; z: number; by?: number };
type TFaces = [TVec, TVec, TVec][];

/** A body of rings with flat sides between them, as paper that is folded around it */
const wrap = (rings: TRing[], sides: number, bottom: number, top: TVec): TFaces => {
  const points = rings.map(({ y, x, z, by = 0 }, row) =>
    Array.from({ length: sides }, (_, index): TVec => {
      const angle = ((index + (row % 2) / 2) / sides) * 2 * Math.PI;
      return [Math.sin(angle) * x, y, Math.cos(angle) * z + by];
    })
  );
  const faces: TFaces = [];
  for (let row = 0; row < rings.length - 1; row += 1)
    for (let index = 0; index < sides; index += 1) {
      const [low, high] = [points[row], points[row + 1]];
      const next = (index + 1) % sides;
      if (row % 2) faces.push([low[index], high[next], high[index]], [low[index], low[next], high[next]]);
      else faces.push([low[index], low[next], high[index]], [low[next], high[next], high[index]]);
    }
  const last = points[rings.length - 1];
  for (let index = 0; index < sides; index += 1) {
    faces.push([last[index], last[(index + 1) % sides], top]);
    faces.push([points[0][(index + 1) % sides], points[0][index], [0, bottom, 0]]);
  }
  return faces;
};

/** Around the middle of the head, which is at HEAD_AT */
const HEAD = wrap(
  [
    { y: -0.52, x: 0.5, z: 0.46 },
    { y: -0.2, x: 0.87, z: 0.76 },
    { y: 0.26, x: 0.84, z: 0.74 },
    { y: 0.58, x: 0.5, z: 0.45 },
  ],
  8,
  -0.6,
  [0, 0.68, 0]
);
const HEAD_SIZE: TVec = [0.86, 0.66, 0.76];
/** The neck, around which the head turns, over the ground */
const NECK = 1.02;
const HEAD_OVER_NECK = 0.42;

/** From the ground up, with the legs under it */
const BODY_MIDDLE = 0.66;
const BODY = wrap(
  [
    { y: 0.2, x: 0.34, z: 0.32 },
    { y: 0.46, x: 0.64, z: 0.58 },
    { y: 0.84, x: 0.62, z: 0.54 },
    { y: 1.12, x: 0.4, z: 0.36 },
  ],
  8,
  0.12,
  [0, 1.2, 0]
);
const BODY_SIZE: TVec = [0.63, 0.6, 0.57];

const circle = (x: number, y: number, rx: number, ry = rx, count = 28) =>
  Array.from({ length: count }, (_, index): [number, number] => {
    const angle = (index / count) * 2 * Math.PI;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });

/** More points on the side in the middle, which has to lie on a round part */
const bendable = (shape: [number, number][]) =>
  shape.flatMap((point, index) => {
    const next = shape[(index + 1) % shape.length];
    const parts = point[0] || next[0] ? 1 : 6;
    return Array.from({ length: parts }, (_, part): [number, number] => [
      mix(point[0], next[0], part / parts),
      mix(point[1], next[1], part / parts),
    ]);
  });

/** Keeps the part of a flat shape on the side where `inside` is over 0. */
const cut = <TPoint extends number[]>(shape: TPoint[], inside: (point: TPoint) => number): TPoint[] =>
  shape.flatMap((point, index) => {
    const next = shape[(index + 1) % shape.length];
    const [here, there] = [inside(point), inside(next)];
    const kept = here >= 0 ? [point] : [];
    if (here >= 0 !== there >= 0) {
      const share = here / (here - there);
      kept.push(point.map((value, at) => mix(value, next[at], share)) as TPoint);
    }
    return kept;
  });

const EYE = { x: 0.335, y: 0.05, width: 0.262, height: 0.3 };
/** A heart of light paper with the eyes in it */
const MASK: [number, number][] = [
  [0, 0.24],
  [0.3, 0.45],
  [0.62, 0.3],
  [0.68, -0.02],
  [0.46, -0.36],
  [0, -0.5],
];
const BELLY: [number, number][] = [
  [-0.36, 0.42],
  [0.36, 0.42],
  [0.43, 0],
  [0.24, -0.42],
  [-0.24, -0.42],
  [-0.43, 0],
];

/** Puts a flat shape on the front of a round part. */
const onFront = ([x, y]: [number, number], [width, height, depth]: TVec, out = 1): TVec => [
  x * out,
  y * out,
  Math.sqrt(Math.max(1 - (x / width) ** 2 - (y / height) ** 2, 0)) * depth * out,
];

/** One feather: two long sides with a fold between them */
const feather = (length: number, width: number): TFaces => {
  const wide = length * 0.42;
  const ridge = width * 0.45;
  return [
    [
      [0, 0, 0],
      [wide, 0, ridge],
      [wide, width, 0],
    ],
    [
      [wide, width, 0],
      [wide, 0, ridge],
      [length, 0, 0],
    ],
    [
      [0, 0, 0],
      [wide, -width, 0],
      [wide, 0, ridge],
    ],
    [
      [wide, -width, 0],
      [length, 0, 0],
      [wide, 0, ridge],
    ],
  ];
};

/** Turns a feather, which points to the right, to an angle over the ground. */
const aim = (point: TVec, angle: number): TVec => {
  const [sin, cos] = [Math.sin(angle * TURN), Math.cos(angle * TURN)];
  return [point[0] * cos - point[1] * sin, point[0] * sin + point[1] * cos, point[2]];
};

const FEATHERS = [
  { length: 0.72, width: 0.19 },
  { length: 0.94, width: 0.2 },
  { length: 1.04, width: 0.19 },
  { length: 0.98, width: 0.17 },
  { length: 0.8, width: 0.15 },
];
/** These come out between the others when the wings are longer than they are, as in the feast of the day. */
const GRAND_FEATHERS = [1.05, 1.2, 1.15].map((length) => ({ length, width: 0.13 }));

// --- Drawing -------------------------------------------------------------------------------------------------------

const EYE_DISTANCE = 9;

/** `scale`: pixels for one unit. The point (0, 0) of the result is on the ground under Plix. */
export function drawPlix(pose: TPose, scale = 1, paper: TPaper = "violet"): TShape[] {
  const coat = RAMPS[paper].map((tone, at) =>
    pose.gold < 0.5 ? blend(tone, GLOW[at], pose.gold * 2) : blend(GLOW[at], RAMPS.gold[at], pose.gold * 2 - 1)
  );
  const light = RAMPS.cream.map((tone, at) => blend(tone, RAMPS.creamGold[at], pose.gold));
  const wide = 1 / Math.sqrt(pose.stretch);

  const turn = turning(pose.yaw, pose.pitch, pose.roll);
  /** Plix tips around its middle and not around its feet, as in the air. */
  const middle = 0.9;
  const place = ([x, y, z]: TVec): TVec => {
    const [px, py, pz] = turn([x * wide, (y - pose.crouch) * pose.stretch - middle, z * wide]);
    return [px * pose.size + pose.x, (py + middle) * pose.size + pose.y, pz * pose.size];
  };
  const project = ([x, y, z]: TVec): [number, number] => {
    const near = EYE_DISTANCE / (EYE_DISTANCE - z);
    // Seen a little from above the ground
    return [x * near * scale, -(y + (near - 1) * -0.9) * scale];
  };
  const paint = (color: TRgb) => css(pose.flash ? blend(color, WHITE, pose.flash) : color);

  const groups: { depth: number; shapes: TShape[] }[] = [];
  const open = (depth: number) => {
    const shapes: TShape[] = [];
    groups.push({ depth, shapes });
    return shapes;
  };
  const side = (shapes: TShape[], face: TVec[], ramp: TRamp, isTwoSided = false, dim = 0, edge = 0) => {
    const points = face.map(place);
    let normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
    if (normal[2] < 0) {
      if (!isTwoSided) return;
      normal = [-normal[0], -normal[1], -normal[2]];
    }
    if (normal[2] < edge) return;
    const shine = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
    shapes.push({ points: points.map(project), fill: paint(toneOf(ramp, 0.16 + shine * 0.74 - dim)) });
  };
  const depthOf = (point: TVec) => place(point)[2];
  const bodyDepth = depthOf([0, BODY_MIDDLE, 0]);

  // The body, with light paper in front
  const body = open(bodyDepth);
  for (const face of BODY) side(body, face, coat);
  const onPart = (shapes: TShape[], flat: [number, number][], at: (point: [number, number]) => TVec, color: TRgb) => {
    const points = flat.map(at).map(place);
    return shapes.push({ points: points.map(project), fill: paint(color) });
  };
  const bodyCenter = place([0, BODY_MIDDLE, 0]);
  const bellyAt = (point: [number, number]): TVec => {
    const [x, y, z] = onFront(point, BODY_SIZE, 1);
    return [x, y + BODY_MIDDLE, z];
  };
  const clipRound = (flat: [number, number][], at: (point: [number, number]) => TVec, center: TVec, edge = 0.02) =>
    cut(flat.map(at).map(place), (point) => point[2] - center[2] - edge * pose.size);
  const shiny = (front: TVec) => Math.max(front[0] * LIGHT[0] + front[1] * LIGHT[1] + front[2] * LIGHT[2], 0);
  const bodyFront = turn([0, 0, 1]);
  for (const half of [-1, 1]) {
    const flat = bendable(cut(BELLY, ([x]) => x * half));
    const shown = clipRound(flat, bellyAt, bodyCenter);
    if (shown.length > 2)
      body.push({
        points: shown.map(project),
        fill: paint(toneOf(light, 0.34 + shiny(bodyFront) * 0.5 - half * 0.09)),
      });
  }

  // The head turns around the neck
  const headTurn = turning(pose.headYaw, pose.headPitch, pose.headRoll);
  const ofHead = (point: TVec): TVec => {
    const [x, y, z] = headTurn([point[0], point[1] + HEAD_OVER_NECK, point[2]]);
    return [x, y + NECK + pose.headUp, z];
  };
  const head = open(bodyDepth + 0.35);
  for (const face of HEAD) side(head, face.map(ofHead), coat);
  const center = place(ofHead([0, 0, 0]));
  const front = unit(sub(place(ofHead([0, 0, 1])), center));
  const faceLight = shiny(front);
  const onFace = (point: [number, number]) => ofHead(onFront(point, HEAD_SIZE, 1.01));
  const faceShape = (flat: [number, number][], color: TRgb, edge = 0.09) => {
    const shown = clipRound(flat, onFace, center, edge);
    if (shown.length > 2) head.push({ points: shown.map(project), fill: paint(color) });
  };
  for (const half of [-1, 1]) {
    const flat = bendable(MASK).map(([x, y]): [number, number] => [x * half, y]);
    faceShape(flat, toneOf(light, 0.42 + faceLight * 0.45 - half * 0.07), 0.02);
  }
  if (front[2] > -0.15)
    for (const half of [-1, 1]) {
      const eyeX = EYE.x * half;
      // From the side there is one eye
      if (sub(place(onFace([eyeX, EYE.y])), center)[2] < 0.3 * pose.size) continue;
      if (pose.eyes < 0.12 || pose.smile > 0.85) {
        const bow = pose.smile > 0.5 ? 0.17 : -0.07;
        const arc = Array.from({ length: 9 }, (_, index): [number, number] => {
          const at = index / 4 - 1;
          return [eyeX + at * 0.19, EYE.y - 0.04 + bow * (1 - at * at) - bow / 2];
        });
        const points = arc.map(onFace).map(place);
        if (points.every((point) => point[2] > center[2]))
          head.push({ points: points.map(project), fill: paint(INK), line: 0.085 * pose.size * scale });
        continue;
      }
      const lid = (pose.eyes * 2 - 1) * EYE.height;
      const floor = (pose.smile * 1.15 - 1) * EYE.height;
      const shape = cut(
        cut(
          circle(eyeX, EYE.y, EYE.width, EYE.height),
          ([x, y]) => EYE.y + lid + (x - eyeX) * half * pose.brow * 0.9 - Math.abs(pose.brow) * 0.07 - y
        ),
        ([x, y]) => y - EYE.y - floor - pose.smile * 0.1 * (1 - ((x - eyeX) / EYE.width) ** 2)
      );
      faceShape(shape, WHITE);
      const at: [number, number] = [eyeX - half * 0.045 + pose.lookX * 0.095, EYE.y - 0.01 + pose.lookY * 0.1];
      const inEye = (flat: [number, number][]) => {
        let kept = flat;
        for (let index = 0; index < shape.length; index += 1) {
          const [one, next] = [shape[index], shape[(index + 1) % shape.length]];
          kept = cut(kept, ([x, y]) => (next[0] - one[0]) * (y - one[1]) - (next[1] - one[1]) * (x - one[0]));
          if (!kept.length) break;
        }
        return kept;
      };
      faceShape(inEye(circle(at[0], at[1], 0.15 * pose.pupil, 0.178 * pose.pupil)), INK);
      faceShape(inEye(circle(at[0] - 0.05, at[1] + 0.075, 0.052 * pose.pupil, 0.056 * pose.pupil, 16)), WHITE);
      faceShape(inEye(circle(at[0] + 0.055, at[1] - 0.07, 0.024 * pose.pupil, 0.024 * pose.pupil, 12)), WHITE);
    }

  // The beak stands out of the face, so it is seen from the side too
  const beakRoot = 0.7;
  const isBeakInFront = front[2] > -0.1;
  const beak = isBeakInFront ? head : open(bodyDepth - 0.1);
  const gape = pose.beak * 0.24;
  const upper: TVec[] = [
    [-0.18, -0.13, beakRoot],
    [0, 0.03, beakRoot + 0.02],
    [0.18, -0.13, beakRoot],
    [0, -0.17 + gape * 0.2, beakRoot + 0.36],
  ];
  const jaw = [
    [-0.15, -0.12],
    [0.15, -0.12],
    [0.12, -0.19 - gape * 0.8],
    [0, -0.25 - gape * 1.1],
    [-0.12, -0.19 - gape * 0.8],
  ] as [number, number][];
  if (front[2] > 0.1) {
    const inBeak = (flat: [number, number][], color: TRgb, out = 0) =>
      onPart(beak, flat, ([x, y]) => ofHead([x, y, beakRoot + out + (-0.12 - y) * 0.3]), color);
    inBeak(jaw, toneOf(RAMPS.beak, 0.22));
    if (pose.beak > 0.05) {
      const inner = jaw.map(([x, y]): [number, number] => [x * 0.8, mix(-0.12, y, 0.86)]);
      inBeak(inner, rgb("#7d1838"), 0.01);
      const low = -0.14 - gape * 0.62;
      inBeak(
        cut(circle(0, low - 0.1, 0.1, 0.1 + gape * 0.3, 16), ([, y]) => y - inner[3][1] * 0.97),
        rgb("#ff6f86"),
        0.02
      );
    }
  } else
    side(
      beak,
      [
        [0.05, -0.16, beakRoot] as TVec,
        [0, -0.25 - gape, beakRoot] as TVec,
        [0, -0.2 - gape, beakRoot + 0.2] as TVec,
      ].map(ofHead),
      RAMPS.beak,
      true,
      0.2
    );
  for (const face of [
    [upper[0], upper[3], upper[1]],
    [upper[1], upper[3], upper[2]],
  ])
    side(beak, face.map(ofHead), RAMPS.beak);

  // A crest of three feathers, as the three planes of the logo
  const isSeenFromBehind = front[2] < 0;
  const crest = open(bodyDepth + (isSeenFromBehind ? 0.4 : 0.3));
  for (const [index, lean] of [-40, 34, -4].entries()) {
    const long = [0.66, 0.6, 0.8][index];
    for (const face of feather(long, 0.22))
      side(
        crest,
        face.map((point) => {
          const [x, y, z] = aim(point, 90 - lean * pose.crestFan - pose.crest);
          return ofHead([x + lean * 0.003, y + 0.28, z - 0.02 - Math.max(y - 0.2, 0) * 0.25]);
        }),
        coat,
        true
      );
  }

  if (pose.crown > 0.01) {
    const size = pose.crown;
    const crown = open(bodyDepth + 0.5);
    const at = (angle: number, y: number, out: number): TVec =>
      ofHead([Math.sin(angle * TURN) * out * size, 0.47 + y * size, Math.cos(angle * TURN) * out * size]);
    const points = 6;
    const teeth = Array.from({ length: points }, (_, index) => (index / points) * 360);
    const sides = teeth.flatMap((angle) => {
      const next = angle + 360 / points;
      const between = angle + 180 / points;
      return [
        [at(angle, 0, 0.4), at(next, 0, 0.4), at(next, 0.24, 0.46), at(between, 0.24, 0.45), at(angle, 0.24, 0.46)],
        [at(angle, 0.24, 0.46), at(next, 0.24, 0.46), at(between, 0.5, 0.47)],
      ];
    });
    const depthOfFace = (face: TVec[]) => face.reduce((sum, point) => sum + place(point)[2], 0) / face.length;
    for (const face of sortBy(sides, depthOfFace)) side(crown, face, RAMPS.gold, true, 0, 0.3);
  }

  // Wings
  for (const half of [-1, 1]) {
    const lift = half < 0 ? pose.wingL : pose.wingR;
    const openness = Math.min(Math.max(lift / 60, 0), 1);
    const shoulder: TVec = [half * mix(0.57, 0.5, openness), 0.95, mix(0.08, -0.05, openness)];
    const sweep = turning(half * -mix(6, 0, openness) - half * pose.sweep, 0, 0);
    const tip = place([shoulder[0] + half * 0.35, 0.6, shoulder[2]]);
    const wing = open(mix(tip[2] + 0.12, bodyDepth - 0.3 + (tip[2] - bodyDepth) * 0.9, openness));
    for (const [index, { length, width }] of [...FEATHERS, ...GRAND_FEATHERS].entries()) {
      const grown =
        index < 5 ? mix(1, pose.span, 0.4 + index * 0.15) : Math.min((pose.span - 1) * 2.4, pose.span * 1.05);
      if (grown <= 0) continue;
      const apart = (index < 5 ? index - 1 : index - 4.5) * 27 * pose.fan;
      const angle = -98 + lift + apart + 12 * (1 - openness);
      for (const face of feather(length * grown * mix(0.86, 1, openness), width * mix(1, pose.span, 0.5))) {
        const points = face.map((point): TVec => {
          const [x, y, z] = aim(point, angle);
          const [sx, sy, sz] = sweep([x * half, y, z + index * 0.012]);
          return [shoulder[0] + sx, shoulder[1] + sy, shoulder[2] + sz];
        });
        side(wing, points, coat, true, index * 0.035);
      }
    }
  }

  // Tail
  const isTailInFront = bodyFront[2] < -0.15;
  const tail = open(bodyDepth + (isTailInFront ? 0.2 : -0.5));
  for (const lean of [-2, 2, -1, 1, 0]) {
    const long = (0.74 - Math.abs(lean) * 0.07) * pose.tailSpan;
    for (const face of feather(long, 0.15 * mix(1, pose.tailSpan, 0.5)))
      side(
        tail,
        face.map((point) => {
          const [x, y, z] = aim(point, -90 + lean * 34 * pose.tailFan);
          const [, ty, tz] = turning(0, 52 + pose.tail, 0)([0, y, z]);
          return [x, ty + 0.5, tz - 0.42] as TVec;
        }),
        coat,
        true,
        0.06
      );
  }

  // Legs reach the ground while the body goes down, and hang in the air
  if (pose.legs > 0.01) {
    const legs = open(bodyDepth - 0.05);
    const ground = (point: TVec): TVec => {
      const [x, y, z] = point;
      const [px, py, pz] = turn([x, y - middle, z]);
      return [px * pose.size + pose.x, (py + middle) * pose.size + pose.y, pz * pose.size];
    };
    for (const half of [-1, 1]) {
      const foot: TVec = [half * (0.26 - pose.hang * 0.1), 0.02 - pose.hang * 0.05, 0.12 - pose.hang * 0.22];
      const hip = place([half * 0.24, 0.3, 0]);
      const ankle = ground([foot[0], foot[1] + 0.04, foot[2] - 0.05]);
      legs.push({ points: [hip, ankle].map(project), fill: paint(RAMPS.beak[1]), line: 0.1 * pose.size * scale });
      const droop = -pose.hang * 0.12;
      const toes: TVec[] = [
        [foot[0], foot[1] + 0.1, foot[2] - 0.1],
        [foot[0] - 0.17, foot[1] + droop, foot[2] + 0.15],
        [foot[0], foot[1] + droop, foot[2] + 0.27],
        [foot[0] + 0.17, foot[1] + droop, foot[2] + 0.15],
      ];
      for (const [fill, face] of [
        [RAMPS.beak[3], [toes[0], toes[1], toes[2]]],
        [RAMPS.beak[2], [toes[0], toes[2], toes[3]]],
      ] as const)
        legs.push({ points: face.map(ground).map(project), fill: paint(fill) });
    }
  }

  return sortBy(groups, "depth").flatMap(({ shapes }) => shapes);
}

/** Closes the hair line between two sides */
const SEAM = 0.7;

export function paintShapes(context: CanvasRenderingContext2D, shapes: TShape[]) {
  context.lineJoin = "round";
  context.lineCap = "round";
  for (const { points, fill, line } of shapes) {
    context.beginPath();
    for (const [x, y] of points) context.lineTo(x, y);
    context.strokeStyle = fill;
    context.lineWidth = line ?? SEAM;
    if (!line) {
      context.closePath();
      context.fillStyle = fill;
      context.fill();
    }
    context.stroke();
  }
}
