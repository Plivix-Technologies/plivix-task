/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TRoomAccess, TRoomKind } from "@/services/office.service";
import { ROOM_DEPTH } from "./layout";
import type { Shapes } from "./shapes";

/** Where someone sits or stands. `turn` is where they look. */
export type TSeat = { x: number; y: number; z: number; turn: number };

/** `solid` is lit by the sun and the lamp of the room, `screen` shines by itself, and `glass` lets you look through */
export type TRoomShapes = { solid: Shapes; screen: Shapes; glass: Shapes };

export type TWalls = { wall: string; cap: string; frame: string };

const DEPTH = ROOM_DEPTH;
const WALL = 0.12;
const HEIGHT = 1.35;
const GLASS = 0.95;
const DOOR = 0.95;

const WOOD = "#c9966b";
const DARK_WOOD = "#8a5f43";
const METAL = "#4b4859";
const CREAM = "#efe9e1";
const LEAF = ["#4f8a5b", "#3f7550", "#6aa06a"];
const CARPETS = ["#7f76b8", "#5f8f93", "#b9806a", "#7a93b8", "#a98a5c", "#8a9a72"];
const BOOKS = ["#d0705c", "#e0b45c", "#5d86c4", "#6fa583", "#8d7cc9"];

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

/** Looks to the front (z) */
const chair = (shapes: Shapes, color: string, x: number, z: number, turn: number) =>
  shapes.at(x, z, turn, () => {
    shapes.tube(METAL, [0.17, 0.04], [0, 0, 0], 10);
    shapes.tube(METAL, [0.035, 0.3], [0, 0.02, 0], 8);
    shapes.soft(color, [0.46, 0.1, 0.44], [0, 0.3, 0]);
    shapes.soft(color, [0.44, 0.46, 0.08], [0, 0.42, -0.22]);
  });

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
  { width, access, floor }: { width: number; access: TRoomAccess; floor: string }
) => {
  solid.box(floor, [width, 0.06, DEPTH], [width / 2, 0, DEPTH / 2]);
  const upright = (size: [number, number], x: number, z: number) => {
    solid.box(wall, [size[0], HEIGHT, size[1]], [x, 0, z]);
    solid.box(cap, [size[0], 0.05, size[1]], [x, HEIGHT, z]);
  };
  upright([width, WALL], width / 2, 0);
  // Half of the wall is of the room next door, which can have its lamp off
  upright([WALL / 2, DEPTH], WALL / 4, DEPTH / 2);
  upright([WALL / 2, DEPTH], width - WALL / 4, DEPTH / 2);
  const pane = width - DOOR - 0.35;
  glass.box("#cfe3ff", [pane, GLASS, 0.03], [pane / 2, 0.06, DEPTH]);
  solid.box(frame, [pane, 0.05, 0.07], [pane / 2, GLASS + 0.04, DEPTH]);
  solid.box(frame, [pane, 0.07, 0.07], [pane / 2, 0, DEPTH]);
  solid.box(frame, [0.06, GLASS + 0.09, 0.07], [pane, 0, DEPTH]);
  solid.box(frame, [0.29, GLASS + 0.09, 0.07], [width - 0.17, 0, DEPTH]);
  // An open door stands inwards
  solid.at(pane + 0.03, DEPTH, access === "open" ? 1.25 : 0, () => {
    solid.box(access === "closed" ? "#c4524e" : WOOD, [DOOR, GLASS + 0.02, 0.05], [DOOR / 2, 0.04, 0]);
    solid.ball(CREAM, 0.035, [DOOR - 0.12, 0.5, 0.05]);
  });
};

const office = (shapes: TRoomShapes, look: number, isOn: boolean): TSeat[] => {
  const { solid, screen } = shapes;
  const carpet = pick(CARPETS, look);
  solid.soft(carpet, [2.7, 0.03, 1.9], [2, 0.06, 1.75], 0.01);
  // The desk stands across, so that its owner looks at the door
  solid.soft(WOOD, [1.75, 0.07, 0.78], [1.95, 0.62, 1.65], 0.03);
  solid.box(CREAM, [0.07, 0.56, 0.68], [1.17, 0.06, 1.65]);
  solid.box(CREAM, [0.42, 0.56, 0.68], [2.58, 0.06, 1.65]);
  solid.box(METAL, [0.2, 0.02, 0.16], [2.35, 0.69, 1.68]);
  solid.box(METAL, [0.04, 0.16, 0.04], [2.35, 0.69, 1.7]);
  solid.soft(METAL, [0.66, 0.4, 0.04], [2.35, 0.8, 1.72], 0.02);
  if (isOn) screen.box("#a9c6ff", [0.6, 0.34, 0.01], [2.35, 0.83, 1.695]);
  solid.soft(CREAM, [0.4, 0.02, 0.14], [1.9, 0.69, 1.48], 0.01);
  solid.tube(pick(BOOKS, look >> 3), [0.045, 0.1], [1.35, 0.69, 1.75], 10);
  chair(solid, carpet, 1.95, 1, 0);
  // Two chairs for visitors
  chair(solid, CREAM, 1.35, 2.62, Math.PI + 0.25);
  chair(solid, CREAM, 2.15, 2.68, Math.PI - 0.1);
  // A shelf with books, on one of two sides
  const shelf = look % 2 ? 0.75 : 3.2;
  solid.box(DARK_WOOD, [0.95, 0.9, 0.28], [shelf, 0.06, 0.24]);
  for (let row = 0; row < 2; row++)
    for (let book = 0; book < 7; book++)
      solid.box(
        pick(BOOKS, look + book * 3 + row),
        [0.08, 0.22 + ((book * 7 + look) % 4) * 0.025, 0.05],
        [shelf - 0.36 + book * 0.115, 0.14 + row * 0.42, 0.39]
      );
  plant(solid, look % 2 ? 3.45 : 0.5, 0.5, 1.15);
  if (look % 3) lamp(shapes, look % 2 ? 0.42 : 3.55, 1.1);
  else plant(solid, 0.45, 2.75, 0.8);
  // A picture on the wall
  solid.box(CREAM, [0.7, 0.5, 0.03], [look % 2 ? 2.4 : 1.4, 0.68, 0.08]);
  solid.box(pick(CARPETS, look >> 2), [0.56, 0.36, 0.03], [look % 2 ? 2.4 : 1.4, 0.75, 0.09]);
  return [
    { x: 1.95, y: 0.4, z: 1, turn: 0 },
    { x: 1.35, y: 0.4, z: 2.62, turn: Math.PI + 0.25 },
    { x: 2.15, y: 0.4, z: 2.68, turn: Math.PI - 0.1 },
    { x: 0.6, y: 0.06, z: 1.7, turn: 1.2 },
    { x: 3.3, y: 0.06, z: 1.9, turn: -1.2 },
  ];
};

const meeting = ({ solid, screen }: TRoomShapes, width: number, isOn: boolean): TSeat[] => {
  const middle = width / 2;
  const long = Math.min(3.4, width - 2.4);
  solid.soft("#5d5792", [long + 1.7, 0.03, 2.5], [middle, 0.06, 1.85], 0.01);
  solid.soft(WOOD, [long, 0.08, 1.05], [middle, 0.6, 1.85], 0.04);
  solid.box(METAL, [0.5, 0.54, 0.4], [middle - long / 4, 0.06, 1.85]);
  solid.box(METAL, [0.5, 0.54, 0.4], [middle + long / 4, 0.06, 1.85]);
  solid.soft(METAL, [1.9, 0.86, 0.06], [middle, 0.4, 0.1], 0.02);
  screen.box(isOn ? "#9d8cff" : "#2b2838", [1.8, 0.76, 0.01], [middle, 0.45, 0.14]);
  if (isOn) {
    screen.box("#efeaff", [0.7, 0.4, 0.01], [middle - 0.42, 0.63, 0.15]);
    screen.box("#efeaff", [0.7, 0.4, 0.01], [middle + 0.42, 0.63, 0.15]);
  }
  plant(solid, 0.5, 0.5, 1.2);
  plant(solid, width - 0.5, 0.5, 1.2);
  const step = long / 3;
  const seats: TSeat[] = [];
  for (const side of [-1, 1])
    for (let index = 0; index < 3; index++) {
      const x = middle + (index - 1) * step;
      const z = 1.85 + side * 0.82;
      const turn = side < 0 ? 0 : Math.PI;
      chair(solid, "#e3ddff", x, z, turn);
      seats.push({ x, y: 0.4, z, turn });
    }
  for (const side of [-1, 1]) {
    const x = middle + side * (long / 2 + 0.42);
    const turn = (-side * Math.PI) / 2;
    chair(solid, "#e3ddff", x, 1.85, turn);
    seats.push({ x, y: 0.4, z: 1.85, turn });
  }
  // Seats across from each other first
  return [1, 4, 0, 5, 2, 3, 6, 7].map((index) => seats[index]!);
};

const team = (shapes: TRoomShapes, width: number, look: number): TSeat[] => {
  const { solid } = shapes;
  const middle = width / 2;
  const color = pick(["#d08a6a", "#6f8fc0", "#6a9a8a"], look);
  solid.tube("#e6ddcf", [1.45, 0.03], [middle, 0.06, 1.85], 40);
  sofa(solid, color, middle, 0.72, 0, 2.1);
  sofa(solid, color, middle - 1.6, 1.95, Math.PI / 2, 1.1);
  chair(solid, CREAM, middle + 1.5, 1.6, -Math.PI / 2 - 0.2);
  chair(solid, CREAM, middle + 1.3, 2.5, -Math.PI / 2 - 0.7);
  solid.tube(WOOD, [0.5, 0.06], [middle, 0.36, 1.85], 28);
  solid.tube(METAL, [0.06, 0.32], [middle, 0.05, 1.85], 8);
  solid.tube(pick(BOOKS, look), [0.045, 0.1], [middle + 0.15, 0.42, 1.8], 10);
  solid.box(CREAM, [0.26, 0.03, 0.18], [middle - 0.18, 0.42, 1.95], { turn: 0.4 });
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

/** Builds a room at the zero point, and gives back where people sit, the best seat first */
export const furnish = (
  shapes: TRoomShapes,
  walls: TWalls,
  room: { id: string; kind: TRoomKind; access: TRoomAccess; width: number; isOn: boolean }
): TSeat[] => {
  const look = lookOf(room.id);
  shell(shapes, walls, { ...room, floor: room.kind === "office" ? "#d9b590" : "#cdaa86" });
  if (room.kind === "office") return office(shapes, look, room.isOn);
  return room.kind === "meeting" ? meeting(shapes, room.width, room.isOn) : team(shapes, room.width, look);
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
