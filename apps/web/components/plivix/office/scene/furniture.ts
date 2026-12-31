/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { orderBy } from "lodash-es";
import type { TRoomAccess, TRoomKind } from "@/services/office.service";
import type { Shapes } from "./shapes";

/** Where someone sits or stands. `turn` is where they look. */
export type TSeat = { x: number; y: number; z: number; turn: number };

/** `solid` is lit by the sun and the lamp of the room, `screen` shines by itself, and `glass` lets you look through */
export type TRoomShapes = { solid: Shapes; screen: Shapes; glass: Shapes };

export type TWalls = { wall: string; cap: string; frame: string };

const WALL = 0.12;
const HEIGHT = 1.35;
const GLASS = 0.95;
const DOOR = 0.95;

const WOOD = "#c79d74";
const DARK_WOOD = "#7d5f4b";
const METAL = "#3f3e49";
const STEEL = "#a9abb8";
const BLACK = "#24242c";
const WHITE = "#f2f1f0";
const CREAM = "#e9e6e1";
const SKY = "#b9d3ea";
const LEAF = ["#4f8a5b", "#3f7550", "#6aa06a"];
/** Two shades of the same carpet tiles, for each kind of room */
const FLOORS: Record<TRoomKind, [string, string]> = {
  office: ["#a5a7b2", "#9d9faa"],
  meeting: ["#7e8296", "#777b8f"],
  team: ["#a09fb0", "#9897a8"],
};
const ACCENTS = ["#6d63b5", "#4f7f8c", "#a5684f", "#4f719f", "#8a7440", "#5f7a52"];
const BINDERS = ["#4a5a82", "#e4e1da", "#7a4b4b", "#4a5a82", "#e4e1da", "#4d6b5c"];

/** The same number for the same room each time, so that a room keeps its look */
export const lookOf = (id: string) => [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);

const pick = <T>(from: T[], number: number) => from[number % from.length]!;

export const plant = (shapes: Shapes, x: number, z: number, size = 1) =>
  shapes.at(x, z, x * 7 + z * 3, () => {
    shapes.tube(CREAM, [0.17 * size, 0.28 * size, 0.12 * size], [0, 0, 0]);
    shapes.tube(DARK_WOOD, [0.02 * size, 0.3 * size], [0, 0.26 * size, 0], 6);
    shapes.ball(LEAF[0]!, 0.24 * size, [0, 0.62 * size, 0], 1.1);
    shapes.ball(LEAF[1]!, 0.17 * size, [0.16 * size, 0.5 * size, 0.08 * size]);
    shapes.ball(LEAF[2]!, 0.16 * size, [-0.14 * size, 0.74 * size, 0.06 * size]);
  });

/** A chair on wheels, with arms. Looks to the front (z) */
const deskChair = (shapes: Shapes, x: number, z: number, turn: number, color = METAL) =>
  shapes.at(x, z, turn, () => {
    shapes.box(BLACK, [0.46, 0.04, 0.06], [0, 0.05, 0]);
    shapes.box(BLACK, [0.06, 0.04, 0.46], [0, 0.05, 0]);
    shapes.tube(STEEL, [0.03, 0.26], [0, 0.06, 0], 6);
    shapes.soft(color, [0.48, 0.09, 0.46], [0, 0.32, 0]);
    shapes.soft(color, [0.44, 0.56, 0.07], [0, 0.44, -0.23], 0.05, { lean: -0.08 });
    for (const side of [-0.26, 0.26]) shapes.box(BLACK, [0.05, 0.04, 0.28], [side, 0.52, 0]);
  });

/** A chair on four legs, for visitors. Looks to the front (z) */
const chair = (shapes: Shapes, color: string, x: number, z: number, turn: number) =>
  shapes.at(x, z, turn, () => {
    for (const side of [-0.19, 0.19])
      for (const end of [-0.18, 0.18]) shapes.box(STEEL, [0.03, 0.3, 0.03], [side, 0.05, end]);
    shapes.soft(color, [0.46, 0.08, 0.44], [0, 0.34, 0]);
    shapes.soft(color, [0.44, 0.4, 0.06], [0, 0.46, -0.22]);
  });

/** A monitor on a desk. Its picture looks to the front (z) */
const monitor = ({ solid, screen }: TRoomShapes, x: number, z: number, turn: number, isOn: boolean, wide = 0.68) => {
  solid.at(x, z, turn, () => {
    solid.box(STEEL, [0.24, 0.02, 0.18], [0, 0.69, 0]);
    solid.box(STEEL, [0.05, 0.2, 0.04], [0, 0.69, -0.03]);
    solid.soft(BLACK, [wide, 0.4, 0.04], [0, 0.83, 0], 0.015);
  });
  screen.at(x, z, turn, () => {
    screen.box(isOn ? "#eef2fb" : "#34333e", [wide - 0.05, 0.35, 0.01], [0, 0.855, 0.021]);
    if (!isOn) return;
    // A page with a side bar and lines, as on a real screen
    screen.box("#5b4fc0", [0.1, 0.35, 0.01], [-wide / 2 + 0.075, 0.855, 0.024]);
    for (const [index, long] of [0.3, 0.38, 0.24].entries())
      screen.box("#a3b2d8", [long, 0.035, 0.01], [-wide / 2 + 0.18 + long / 2, 1.1 - index * 0.09, 0.024]);
  });
};

/** What lies in front of a monitor, for someone who sits at the front (z) of it */
const typing = (shapes: Shapes, x: number, z: number, turn: number) =>
  shapes.at(x, z, turn, () => {
    shapes.box(METAL, [0.38, 0.02, 0.13], [0, 0.69, 0]);
    shapes.soft(METAL, [0.06, 0.025, 0.1], [0.28, 0.69, 0], 0.01);
  });

const whiteboard = (shapes: Shapes, x: number, wide = 1.3) => {
  shapes.box(STEEL, [wide, 0.72, 0.03], [x, 0.52, 0.08]);
  shapes.box("#fbfbfd", [wide - 0.07, 0.65, 0.03], [x, 0.555, 0.09]);
  shapes.box("#5b6fc4", [wide * 0.3, 0.025, 0.01], [x - wide * 0.25, 1.05, 0.11]);
  shapes.box("#c4605b", [wide * 0.22, 0.025, 0.01], [x - wide * 0.28, 0.95, 0.11]);
  shapes.box("#5b6fc4", [wide * 0.26, 0.025, 0.01], [x - wide * 0.26, 0.85, 0.11]);
  for (const [index, color] of ["#f0cf63", "#8cc7a1", "#f0a08a"].entries())
    shapes.box(color, [0.13, 0.13, 0.01], [x + wide * (0.12 + index * 0.13), 0.88, 0.11]);
};

const window = (shapes: Shapes, x: number, wide: number) => {
  shapes.box(WHITE, [wide, 0.82, 0.04], [x, 0.42, 0.07]);
  const pane = (wide - 0.15) / 2;
  for (const side of [-1, 1]) shapes.box(SKY, [pane, 0.72, 0.03], [x + side * (pane / 2 + 0.025), 0.47, 0.085]);
};

/** A shelf with folders */
const shelf = (shapes: Shapes, x: number, look: number) => {
  shapes.box(WHITE, [1, 1.12, 0.32], [x, 0.06, 0.24]);
  for (let row = 0; row < 3; row++) {
    shapes.box("#8f8d98", [0.92, 0.29, 0.02], [x, 0.12 + row * 0.35, 0.4]);
    const count = 5 + ((look + row) % 4);
    for (let index = 0; index < count; index++)
      shapes.box(
        pick(BINDERS, look + row * 2 + (index >> 1)),
        [0.085, 0.25, 0.04],
        [x - 0.4 + index * 0.1, 0.12 + row * 0.35, 0.41]
      );
  }
};

const drawers = (shapes: Shapes, x: number, z: number) => {
  shapes.box(CREAM, [0.4, 0.5, 0.56], [x, 0.06, z]);
  for (const y of [0.13, 0.29, 0.45]) shapes.box(STEEL, [0.16, 0.02, 0.02], [x, y, z + 0.285]);
};

/** Looks to the front (z) */
export const sofa = (shapes: Shapes, color: string, x: number, z: number, turn: number, width = 1.7) =>
  shapes.at(x, z, turn, () => {
    shapes.soft(color, [width, 0.26, 0.72], [0, 0.08, 0], 0.08);
    shapes.soft(color, [width, 0.5, 0.2], [0, 0.18, -0.34], 0.08);
    shapes.soft(color, [0.2, 0.42, 0.74], [-width / 2, 0.08, 0], 0.08);
    shapes.soft(color, [0.2, 0.42, 0.74], [width / 2, 0.08, 0], 0.08);
  });

const lamp = ({ solid, screen }: TRoomShapes, x: number, z: number) => {
  solid.tube(METAL, [0.14, 0.03], [x, 0, z]);
  solid.tube(METAL, [0.018, 1.05], [x, 0, z], 6);
  screen.tube("#ffdca3", [0.11, 0.22, 0.17], [x, 1.02, z]);
};

/** Walls at the back and the sides, and glass with a door at the front */
const shell = (
  { solid, glass }: TRoomShapes,
  { wall, cap, frame }: TWalls,
  { width, depth, access, kind }: { width: number; depth: number; access: TRoomAccess; kind: TRoomKind }
) => {
  const [tile, other] = FLOORS[kind];
  solid.box(tile, [width, 0.06, depth], [width / 2, 0, depth / 2]);
  // Every second tile has the other shade
  const [across, along] = [Math.round(width / 0.85), Math.round(depth / 0.85)];
  const [long, deep] = [width / across, depth / along];
  for (let column = 0; column < across; column++)
    for (let row = column % 2; row < along; row += 2)
      solid.box(other, [long, 0.004, deep], [(column + 0.5) * long, 0.06, (row + 0.5) * deep]);
  const upright = (size: [number, number], x: number, z: number) => {
    solid.box(wall, [size[0], HEIGHT, size[1]], [x, 0, z]);
    solid.box(cap, [size[0], 0.05, size[1]], [x, HEIGHT, z]);
  };
  upright([width, WALL], width / 2, 0);
  // Half of the wall is of the room next door, which can have its lamp off
  upright([WALL / 2, depth], WALL / 4, depth / 2);
  upright([WALL / 2, depth], width - WALL / 4, depth / 2);
  const pane = width - DOOR - 0.35;
  glass.box("#cfe3ff", [pane, GLASS, 0.03], [pane / 2, 0.06, depth]);
  solid.box(frame, [pane, 0.05, 0.07], [pane / 2, GLASS + 0.04, depth]);
  solid.box(frame, [pane, 0.07, 0.07], [pane / 2, 0, depth]);
  solid.box(frame, [0.06, GLASS + 0.09, 0.07], [pane, 0, depth]);
  solid.box(frame, [0.29, GLASS + 0.09, 0.07], [width - 0.17, 0, depth]);
  // An open door stands inwards
  solid.at(pane + 0.03, depth, access === "open" ? 1.25 : 0, () => {
    solid.box(access === "closed" ? "#c4524e" : WOOD, [DOOR, GLASS + 0.02, 0.05], [DOOR / 2, 0.04, 0]);
    solid.ball(CREAM, 0.035, [DOOR - 0.12, 0.5, 0.05]);
  });
};

const office = (shapes: TRoomShapes, look: number, isOn: boolean): TSeat[] => {
  const { solid } = shapes;
  const accent = pick(ACCENTS, look);
  solid.soft(accent, [2.6, 0.025, 1.7], [2.1, 0.064, 1.75], 0.01);
  // The desk stands across, so that its owner looks at the door, with a second part along the left
  solid.soft(WOOD, [1.95, 0.06, 0.76], [2.05, 0.63, 1.72], 0.02);
  solid.soft(WOOD, [0.62, 0.06, 1.15], [1.38, 0.629, 0.98], 0.02);
  solid.box(WHITE, [1.75, 0.4, 0.03], [2.05, 0.23, 2.02]);
  for (const x of [1.14, 2.96]) solid.box(STEEL, [0.05, 0.57, 0.68], [x, 0.06, 1.72]);
  solid.box(STEEL, [0.54, 0.57, 0.05], [1.38, 0.06, 0.46]);
  drawers(solid, 2.68, 1.68);
  monitor(shapes, 2.42, 1.78, Math.PI, isOn);
  typing(solid, 2.3, 1.5, 0);
  // This one is seen from the front of the office
  monitor(shapes, 1.24, 0.95, Math.PI / 2 - 0.25, isOn, 0.72);
  solid.box("#fdfdfd", [0.22, 0.02, 0.3], [1.72, 0.69, 1.72], { turn: 0.2 });
  solid.box("#fdfdfd", [0.22, 0.02, 0.3], [1.5, 0.69, 1.8], { turn: -0.1 });
  solid.tube(accent, [0.045, 0.1], [1.95, 0.69, 1.85], 10);
  // A lamp on the desk
  solid.tube(METAL, [0.08, 0.02], [2.84, 0.69, 1.52], 12);
  solid.box(METAL, [0.025, 0.34, 0.025], [2.84, 0.7, 1.52]);
  shapes.screen.box(isOn ? "#fff0cf" : "#6d6a78", [0.3, 0.035, 0.09], [2.74, 1.03, 1.52]);
  deskChair(solid, 2.15, 1.08, 0);
  // Two chairs for visitors
  chair(solid, accent, 1.55, 2.75, Math.PI + 0.2);
  chair(solid, accent, 2.35, 2.78, Math.PI - 0.1);
  shelf(solid, 3.3, look);
  if (look % 2) window(solid, 1.75, 1.6);
  else whiteboard(solid, 1.9, 1.5);
  plant(solid, 0.45, 0.5, 1.15);
  if (look % 3) plant(solid, 0.42, 2.85, 0.8);
  else {
    // A cabinet with a printer
    solid.box(WHITE, [0.5, 0.55, 0.9], [0.4, 0.06, 2.6]);
    solid.box(STEEL, [0.02, 0.45, 0.02], [0.655, 0.11, 2.6]);
    solid.soft(METAL, [0.4, 0.22, 0.46], [0.38, 0.61, 2.5], 0.03);
    solid.box("#fdfdfd", [0.2, 0.02, 0.3], [0.5, 0.75, 2.5]);
  }
  return [
    { x: 2.15, y: 0.4, z: 1.08, turn: 0 },
    { x: 1.55, y: 0.4, z: 2.75, turn: Math.PI + 0.2 },
    { x: 2.35, y: 0.4, z: 2.78, turn: Math.PI - 0.1 },
    { x: 0.7, y: 0.06, z: 1.8, turn: 1.2 },
    { x: 3.45, y: 0.06, z: 2.1, turn: -1.2 },
  ];
};

/** A big screen on the wall, with the slides of a talk when it is on */
const wallScreen = ({ solid, screen }: TRoomShapes, x: number, isOn: boolean) => {
  solid.soft(BLACK, [1.9, 0.86, 0.06], [x, 0.44, 0.1], 0.02);
  screen.box(isOn ? "#f4f6fc" : "#2b2a34", [1.8, 0.76, 0.01], [x, 0.49, 0.14]);
  if (!isOn) return;
  screen.box("#3b3486", [0.62, 0.05, 0.01], [x - 0.5, 1.12, 0.15]);
  for (const [index, long] of [0.6, 0.5, 0.55].entries())
    screen.box("#b8bfd4", [long, 0.035, 0.01], [x - 0.81 + long / 2, 0.98 - index * 0.1, 0.15]);
  for (const [index, high] of [0.18, 0.3, 0.24, 0.42].entries())
    screen.box(index === 3 ? "#5b4fc0" : "#9fb0e0", [0.13, high, 0.01], [x + 0.15 + index * 0.18, 0.58, 0.15]);
};

const laptop = ({ solid, screen }: TRoomShapes, x: number, z: number, turn: number, isOn: boolean) => {
  solid.at(x, z, turn, () => {
    solid.box(STEEL, [0.34, 0.02, 0.22], [0, 0.68, 0]);
    solid.box(METAL, [0.34, 0.23, 0.015], [0, 0.69, 0.12]);
  });
  screen.at(x, z, turn, () => screen.box(isOn ? "#dfe6fa" : "#34333e", [0.31, 0.19, 0.005], [0, 0.71, 0.109]));
};

const meeting = (shapes: TRoomShapes, width: number, depth: number, isOn: boolean): TSeat[] => {
  const { solid } = shapes;
  const middle = width / 2;
  const center = depth / 2 + 0.2;
  // In a deep room the table goes from the screen to the door
  const isDeep = depth > 5;
  const long = isDeep ? 3 : Math.min(3.4, width - 2.4);
  const seats: TSeat[] = [];
  const table = () => {
    solid.soft(WOOD, [long, 0.07, 1.1], [0, 0.61, 0], 0.03);
    for (const x of [-long / 3, long / 3]) {
      solid.box(METAL, [0.08, 0.53, 0.6], [x, 0.08, 0]);
      solid.box(METAL, [0.12, 0.03, 0.8], [x, 0.06, 0]);
    }
    // Where the cables come out
    solid.box(METAL, [0.5, 0.01, 0.12], [0, 0.68, 0]);
  };
  const turn = isDeep ? Math.PI / 2 : 0;
  solid.at(middle, center, turn, table);
  const seat = (along: number, side: number, isEnd = false) => {
    const [away, look] = isEnd ? [0, (-Math.sign(along) * Math.PI) / 2] : [side * 0.86, side < 0 ? 0 : Math.PI];
    const [x, z] = isDeep ? [middle + away, center - along] : [middle + along, center + away];
    seats.push({ x, y: 0.4, z, turn: look + turn });
    deskChair(solid, x, z, look + turn, "#4a4a58");
  };
  const step = long / 3;
  for (const along of [0, -step, step]) for (const side of [-1, 1]) seat(along, side);
  seat(-long / 2 - 0.42, 0, true);
  if (!isDeep) seat(long / 2 + 0.42, 0, true);
  // Laptops and paper on a few places
  for (const index of [0, 3, 4]) {
    const { x, z, turn: look } = seats[index]!;
    laptop(shapes, x + Math.sin(look) * 0.52, z + Math.cos(look) * 0.52, look, isOn);
  }
  for (const index of [1, 2]) {
    const { x, z, turn: look } = seats[index]!;
    solid.box("#fdfdfd", [0.2, 0.012, 0.28], [x + Math.sin(look) * 0.52, 0.68, z + Math.cos(look) * 0.52], {
      turn: look + 0.1,
    });
  }
  wallScreen(shapes, middle, isOn);
  if (width > 5.6) whiteboard(solid, middle + 1.85, 1);
  plant(solid, 0.45, 0.5, 1.2);
  if (width <= 5.6) plant(solid, width - 0.45, 0.5, 1.1);
  if (isDeep) {
    // A low cabinet with water and glasses
    solid.box(WHITE, [0.42, 0.55, 1.5], [0.32, 0.06, depth - 1.6]);
    solid.box(WOOD, [0.46, 0.04, 1.56], [0.32, 0.61, depth - 1.6]);
    solid.tube(SKY, [0.05, 0.22], [0.32, 0.65, depth - 1.9], 10);
    for (const z of [1.6, 1.45, 1.3]) solid.tube(WHITE, [0.04, 0.09], [0.32, 0.65, depth - z], 10);
  }
  return seats;
};

const team = (shapes: TRoomShapes, width: number, look: number): TSeat[] => {
  const { solid } = shapes;
  const middle = width / 2;
  const color = pick(["#5d6c8f", "#6a6795", "#56807c"], look);
  solid.soft("#c9c7d2", [3.4, 0.025, 2.1], [middle, 0.064, 1.8], 0.01);
  sofa(solid, color, middle, 0.72, 0, 2.1);
  sofa(solid, color, middle - 1.6, 1.95, Math.PI / 2, 1.1);
  chair(solid, METAL, middle + 1.5, 1.6, -Math.PI / 2 - 0.2);
  chair(solid, METAL, middle + 1.3, 2.5, -Math.PI / 2 - 0.7);
  solid.soft(WOOD, [1.1, 0.06, 0.6], [middle, 0.36, 1.85], 0.02);
  for (const x of [-0.45, 0.45]) solid.box(METAL, [0.05, 0.31, 0.5], [middle + x, 0.06, 1.85]);
  solid.tube(WHITE, [0.045, 0.1], [middle + 0.3, 0.42, 1.8], 10);
  solid.box("#fdfdfd", [0.3, 0.02, 0.22], [middle - 0.2, 0.42, 1.9], { turn: 0.3 });
  window(solid, middle, 2);
  lamp(shapes, middle + 1.45, 0.45);
  plant(solid, 0.5, 0.5, 1.25);
  plant(solid, width - 0.45, 0.45, 0.9);
  return [
    { x: middle - 0.5, y: 0.36, z: 0.78, turn: 0 },
    { x: middle + 0.5, y: 0.36, z: 0.78, turn: 0 },
    { x: middle - 1.55, y: 0.36, z: 1.95, turn: Math.PI / 2 },
    { x: middle + 1.5, y: 0.4, z: 1.6, turn: -Math.PI / 2 - 0.2 },
    { x: middle + 1.3, y: 0.4, z: 2.5, turn: -Math.PI / 2 - 0.7 },
    { x: middle, y: 0.06, z: 2.75, turn: Math.PI },
    { x: middle - 0.9, y: 0.06, z: 2.75, turn: Math.PI - 0.4 },
  ];
};

const DESK = 1.5;

/** Two rows of desks where the whole team works, across from each other */
const hall = (shapes: TRoomShapes, width: number, isOn: boolean): TSeat[] => {
  const { solid } = shapes;
  const seats: TSeat[] = [];
  const groups = Math.floor((width - 1) / (2 * DESK + 0.4));
  const gap = (width - groups * 2 * DESK) / (groups + 1);
  for (const z of [1.95, 4.35])
    for (let group = 0; group < groups; group++) {
      const middle = gap * (group + 1) + (2 * group + 1) * DESK;
      solid.soft(WOOD, [2 * DESK, 0.06, 1.3], [middle, 0.63, z], 0.02);
      for (const x of [-DESK + 0.08, 0, DESK - 0.08]) solid.box(STEEL, [0.05, 0.57, 1.15], [middle + x, 0.06, z]);
      // The low wall between the two sides
      solid.soft("#6d6a94", [2 * DESK - 0.1, 0.3, 0.05], [middle, 0.69, z], 0.02);
      for (const side of [-1, 1])
        for (const half of [-1, 1]) {
          const x = middle + (half * DESK) / 2;
          const turn = side < 0 ? Math.PI : 0;
          monitor(shapes, x, z + side * 0.2, turn, isOn, 0.62);
          typing(solid, x, z + side * 0.46, turn);
          const chairAt = z + side * 0.92;
          deskChair(solid, x, chairAt, turn + Math.PI);
          seats.push({ x, y: 0.4, z: chairAt, turn: turn + Math.PI });
        }
      solid.tube(WHITE, [0.04, 0.09], [middle - 0.12, 0.69, z + 0.45], 10);
      solid.box("#fdfdfd", [0.2, 0.012, 0.28], [middle + 0.1, 0.69, z - 0.42], { turn: 0.2 });
    }
  wallScreen(shapes, width / 2, isOn);
  whiteboard(solid, width / 2 - 2.2, 1.7);
  window(solid, width / 2 + 2.2, 1.9);
  plant(solid, 0.4, 0.45, 1.3);
  plant(solid, width - 0.4, 0.45, 1.3);
  return orderBy(seats, ({ z }) => z, "desc");
};

/** Builds a room at the zero point, and gives back where people sit, the best seat first */
export const furnish = (
  shapes: TRoomShapes,
  walls: TWalls,
  room: {
    id: string;
    kind: TRoomKind;
    access: TRoomAccess;
    width: number;
    depth: number;
    isOn: boolean;
    isHall: boolean;
  }
): TSeat[] => {
  const look = lookOf(room.id);
  shell(shapes, walls, room);
  if (room.kind === "office") return office(shapes, look, room.isOn);
  if (room.isHall) return hall(shapes, room.width, room.isOn);
  return room.kind === "meeting" ? meeting(shapes, room.width, room.depth, room.isOn) : team(shapes, room.width, look);
};

/** Open floor with something to sit on */
export const furnishLounge = (shapes: Shapes, width: number) => {
  plant(shapes, 0.6, 0.6, 1.5);
  if (width < 3.5) return;
  const middle = width / 2;
  shapes.tube("#b9b0dc", [Math.min(1.5, middle - 0.3), 0.02], [middle, 0, 1.8], 40);
  sofa(shapes, "#7c70b8", middle, 0.75, 0);
  shapes.tube(WOOD, [0.42, 0.06], [middle, 0.32, 1.75], 24);
  shapes.tube(METAL, [0.05, 0.32], [middle, 0, 1.75], 8);
  plant(shapes, width - 0.6, 0.6, 1.2);
  if (width < 7) return;
  // A coffee bar
  shapes.soft(CREAM, [1.6, 0.8, 0.55], [width - 1.7, 0, 2], 0.04);
  shapes.soft(DARK_WOOD, [1.7, 0.06, 0.65], [width - 1.7, 0.8, 2], 0.02);
  shapes.soft(METAL, [0.36, 0.36, 0.3], [width - 2.1, 0.86, 2], 0.04);
  for (const x of [-0.4, 0, 0.4]) shapes.tube("#e0b45c", [0.05, 0.1], [width - 1.5 + x / 2, 0.86, 2.05], 10);
};
