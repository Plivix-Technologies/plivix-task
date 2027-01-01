/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TRoomAccess, TRoomKind } from "@/services/office.service";
import {
  ACCENTS,
  BLACK,
  CREAM,
  DARK_WOOD,
  METAL,
  SKY,
  STEEL,
  WHITE,
  WOOD,
  chair,
  deskChair,
  drawers,
  hall,
  laptop,
  lookOf,
  meeting,
  monitor,
  pick,
  plant,
  shelf,
  shell,
  sofa,
  team,
  typing,
  whiteboard,
  window,
} from "./furniture";
import type { TFinish, TRoomShapes, TSeat, TWalls } from "./furniture";
import type { TOfficeStyle } from "./layout";
import { blend } from "./shapes";
import type { Shapes } from "./shapes";

const WALNUT = "#6b4a36";
const PANEL = "#5a3d2d";
const LEATHER = "#3a2a26";
const COGNAC = "#9a5b35";
const GOLD = "#d2a957";
const GLOW = "#ffd98f";

const classic = (shapes: TRoomShapes, look: number, isOn: boolean, accent: string): TSeat[] => {
  const { solid } = shapes;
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

/** The desk of a developer stands at the back wall, so that the code on the screens is seen from the front */
const development = (shapes: TRoomShapes, look: number, isOn: boolean, accent: string): TSeat[] => {
  const { solid, screen } = shapes;
  solid.soft("#4b4a5b", [2.9, 0.025, 1.5], [1.95, 0.064, 1.35], 0.01);
  // A line of light on the wall above the desk
  screen.box(isOn ? accent : blend(accent, BLACK, 0.55), [2.9, 0.035, 0.02], [1.85, 1.27, 0.09]);
  solid.soft("#5d5a6d", [2.9, 0.06, 0.8], [1.85, 0.63, 0.58], 0.02);
  for (const x of [0.48, 3.22]) solid.box(BLACK, [0.06, 0.57, 0.7], [x, 0.06, 0.58]);
  for (const [x, turn] of [
    [0.98, 0.3],
    [1.85, 0],
    [2.72, -0.3],
  ] as const) {
    solid.at(x, 0.42, turn, () => {
      solid.box(STEEL, [0.24, 0.02, 0.18], [0, 0.69, 0]);
      solid.soft(BLACK, [0.84, 0.48, 0.04], [0, 0.76, 0], 0.015);
    });
    screen.at(x, 0.42, turn, () => {
      screen.box(isOn ? "#1b1d2b" : "#2b2a34", [0.79, 0.43, 0.01], [0, 0.785, 0.021]);
      if (!isOn) return;
      // Lines of code
      for (let line = 0; line < 6; line++) {
        const inwards = [0, 0.06, 0.12, 0.12, 0.06, 0][line]!;
        const long = 0.16 + ((look + line * 5) % 4) * 0.06;
        const color = pick(["#8fd6a3", "#8ab4ff", "#f0b36a", "#d79bf0"], look + line);
        screen.box(color, [long, 0.025, 0.01], [-0.34 + inwards + long / 2, 1.14 - line * 0.062, 0.024]);
        screen.box("#7d83a3", [0.14, 0.025, 0.01], [-0.3 + inwards + long + 0.07, 1.14 - line * 0.062, 0.024]);
      }
    });
  }
  typing(solid, 1.85, 0.8, Math.PI);
  solid.tube(accent, [0.045, 0.1], [2.5, 0.69, 0.82], 10);
  deskChair(solid, 1.85, 1.32, Math.PI, "#2f2e39");
  // A rack of servers with its lights
  solid.box(BLACK, [0.56, 1.22, 0.5], [3.56, 0.06, 0.4]);
  for (let row = 0; row < 6; row++) {
    solid.box("#4a4956", [0.48, 0.13, 0.02], [3.56, 0.16 + row * 0.18, 0.655]);
    for (const [index, x] of [3.4, 3.47, 3.54].entries())
      screen.box((row + index + look) % 4 ? "#57d98b" : "#f0a64b", [0.035, 0.035, 0.01], [x, 0.21 + row * 0.18, 0.67]);
  }
  // Bean bags to think in
  for (const [x, z, color] of [
    [0.75, 2.35, accent],
    [1.75, 2.75, "#5b5a6b"],
  ] as const) {
    solid.ball(color, 0.4, [x, 0.28, z], 0.62);
    solid.ball(blend(color, WHITE, 0.06), 0.27, [x - 0.08, 0.5, z - 0.14], 0.7);
  }
  plant(solid, 3.55, 1.3, 0.8);
  return [
    { x: 1.85, y: 0.4, z: 1.32, turn: Math.PI },
    { x: 0.75, y: 0.42, z: 2.35, turn: 0.6 },
    { x: 1.75, y: 0.42, z: 2.75, turn: Math.PI },
    { x: 2.75, y: 0.06, z: 1.7, turn: Math.PI },
    { x: 3.4, y: 0.06, z: 2.3, turn: -2 },
  ];
};

const SWATCHES = ["#ef6f6c", "#f5b94a", "#57b894", "#4f8fe0", "#9a6be0", "#f08fb4"];

/** A white table with color all around: pictures on the wall, an easel and stools */
const creative = (shapes: TRoomShapes, look: number, isOn: boolean, accent: string): TSeat[] => {
  const { solid, screen } = shapes;
  solid.tube(blend(accent, WHITE, 0.35), [1.3, 0.02], [2.05, 0.064, 1.75], 36);
  solid.tube(blend(accent, WHITE, 0.7), [0.95, 0.022], [2.05, 0.066, 1.75], 36);
  // Pictures on the wall
  for (let index = 0; index < 8; index++) {
    const [x, y] = [1.15 + (index % 4) * 0.5, index < 4 ? 0.9 : 0.5];
    solid.box(WHITE, [0.42, 0.34, 0.02], [x, y, 0.08]);
    solid.box(pick(SWATCHES, look + index * 5), [0.36, 0.28, 0.01], [x, y + 0.03, 0.095]);
    if (index % 2) solid.box(pick(SWATCHES, look + index * 5 + 2), [0.16, 0.14, 0.01], [x + 0.05, y + 0.06, 0.102]);
  }
  solid.soft(WHITE, [2, 0.06, 0.85], [2.05, 0.63, 1.65], 0.02);
  for (const x of [1.2, 2.9])
    for (const lean of [-0.25, 0.25]) solid.box(WOOD, [0.06, 0.6, 0.06], [x, 0.05, 1.65 + lean], { lean });
  // A screen to draw on, and one that is seen from the front
  solid.soft(BLACK, [0.66, 0.03, 0.42], [2.15, 0.72, 1.62], 0.01, { lean: 0.2 });
  screen.box(isOn ? "#f7d9e6" : "#34333e", [0.6, 0.01, 0.36], [2.15, 0.752, 1.62], { lean: 0.2 });
  solid.at(1.3, 1.5, Math.PI / 2 - 0.9, () => {
    solid.box(STEEL, [0.22, 0.14, 0.03], [0, 0.69, -0.03]);
    solid.soft(WHITE, [0.72, 0.44, 0.04], [0, 0.8, 0], 0.015);
  });
  screen.at(1.3, 1.5, Math.PI / 2 - 0.9, () => {
    screen.box(isOn ? "#fff6ea" : "#34333e", [0.66, 0.38, 0.01], [0, 0.83, 0.021]);
    if (!isOn) return;
    for (const [index, color] of [0, 2, 3].map((step) => pick(SWATCHES, look + step)).entries())
      screen.box(color, [0.17, 0.26 - index * 0.05, 0.01], [-0.2 + index * 0.2, 0.87, 0.026]);
  });
  // Pens
  solid.tube(CREAM, [0.05, 0.11], [2.8, 0.69, 1.45], 10);
  for (const [index, x] of [2.77, 2.8, 2.83].entries())
    solid.box(pick(SWATCHES, index), [0.018, 0.13, 0.018], [x, 0.76, 1.45]);
  deskChair(solid, 2.15, 1, 0, pick(SWATCHES, look + 3));
  // An easel
  solid.at(3.4, 1.15, -0.5, () => {
    for (const x of [-0.25, 0.25]) solid.box(WOOD, [0.045, 1.2, 0.045], [x, 0.05, 0], { lean: -0.12 });
    solid.box(WOOD, [0.6, 0.05, 0.1], [0, 0.42, 0.06]);
    solid.box(WHITE, [0.62, 0.68, 0.03], [0, 0.47, 0.06], { lean: -0.12 });
    solid.box(pick(SWATCHES, look), [0.34, 0.3, 0.01], [-0.08, 0.72, 0.08], { lean: -0.12 });
    solid.box(pick(SWATCHES, look + 2), [0.24, 0.2, 0.01], [0.12, 0.58, 0.1], { lean: -0.12 });
  });
  // Cubes with rolls of paper
  solid.box(WHITE, [0.5, 0.62, 1.1], [0.38, 0.06, 2.35]);
  for (const [index, z] of [2.02, 2.36, 2.7].entries()) {
    solid.box(pick(SWATCHES, look + index + 1), [0.02, 0.44, 0.28], [0.635, 0.15, z]);
    solid.tube(pick(SWATCHES, look + index + 4), [0.05, 0.3 - index * 0.06], [0.38, 0.68, z], 10);
  }
  // Round stools for visitors
  for (const [x, z, color] of [
    [1.6, 2.72, pick(SWATCHES, look + 1)],
    [2.45, 2.76, pick(SWATCHES, look + 2)],
  ] as const) {
    solid.tube(WOOD, [0.05, 0.3, 0.2], [x, 0.05, z], 10);
    solid.tube(color, [0.24, 0.09], [x, 0.34, z]);
  }
  plant(solid, 0.48, 0.5, 1.15);
  return [
    { x: 2.15, y: 0.4, z: 1, turn: 0 },
    { x: 1.6, y: 0.4, z: 2.72, turn: Math.PI },
    { x: 2.45, y: 0.4, z: 2.76, turn: Math.PI },
    { x: 0.95, y: 0.06, z: 1.9, turn: 1.2 },
    { x: 3.45, y: 0.06, z: 2.1, turn: -1.2 },
  ];
};

/** Numbers that go up on the wall, a desk to call from and a round table to sit down with a client */
const sales = (shapes: TRoomShapes, look: number, isOn: boolean, accent: string): TSeat[] => {
  const { solid, screen } = shapes;
  solid.soft(BLACK, [1.7, 0.82, 0.05], [1.75, 0.46, 0.09], 0.02);
  screen.box(isOn ? "#f3f7fd" : "#2b2a34", [1.6, 0.72, 0.01], [1.75, 0.51, 0.12]);
  if (isOn) {
    screen.box("#33415f", [0.5, 0.045, 0.01], [1.28, 1.12, 0.13]);
    for (let bar = 0; bar < 6; bar++)
      screen.box(bar === 5 ? "#2fa36b" : "#86b7e6", [0.15, 0.13 + bar * 0.075, 0.01], [1.12 + bar * 0.25, 0.57, 0.13]);
  }
  // The desk is at the right, across from the door
  solid.soft(WOOD, [0.76, 0.06, 1.7], [2.75, 0.63, 1.35], 0.02);
  for (const z of [0.55, 2.15]) solid.box(STEEL, [0.68, 0.57, 0.05], [2.75, 0.06, z]);
  solid.box(accent, [0.03, 0.42, 1.5], [2.4, 0.2, 1.35]);
  monitor(shapes, 2.66, 0.98, Math.PI / 2, isOn);
  monitor(shapes, 2.66, 1.72, Math.PI / 2 - 0.35, isOn);
  typing(solid, 2.95, 1.35, Math.PI / 2);
  // A phone
  solid.soft(BLACK, [0.2, 0.05, 0.17], [2.9, 0.69, 0.72], 0.01);
  solid.soft(METAL, [0.07, 0.04, 0.2], [2.85, 0.74, 0.72], 0.01);
  deskChair(solid, 3.38, 1.35, -Math.PI / 2, accent);
  // A cup for each good month
  solid.box(WHITE, [0.95, 0.05, 0.24], [3.3, 0.82, 0.19]);
  for (const [index, x] of [3, 3.3, 3.6].entries()) {
    solid.box(DARK_WOOD, [0.12, 0.05, 0.12], [x, 0.87, 0.19]);
    solid.tube(GOLD, [0.03, 0.08], [x, 0.92, 0.19], 8);
    solid.tube(GOLD, [0.08, 0.1 + ((look + index) % 2) * 0.05, 0.04], [x, 0.99, 0.19], 12);
  }
  solid.tube(blend(accent, WHITE, 0.25), [0.98, 0.02], [1.2, 0.064, 1.95], 36);
  solid.tube(WHITE, [0.48, 0.05], [1.2, 0.56, 1.95], 28);
  solid.tube(STEEL, [0.05, 0.5], [1.2, 0.07, 1.95], 10);
  solid.tube(STEEL, [0.26, 0.03], [1.2, 0.07, 1.95]);
  laptop(shapes, 1.2, 1.92, 0.4, isOn);
  chair(solid, accent, 0.5, 1.8, 1.4);
  chair(solid, accent, 1.92, 2.05, -1.4);
  plant(solid, 0.42, 0.5, 1.15);
  return [
    { x: 3.38, y: 0.4, z: 1.35, turn: -Math.PI / 2 },
    { x: 0.5, y: 0.4, z: 1.8, turn: 1.4 },
    { x: 1.92, y: 0.4, z: 2.05, turn: -1.4 },
    { x: 1.2, y: 0.06, z: 1.15, turn: 0 },
    { x: 2, y: 0.06, z: 1.15, turn: 0 },
  ];
};

/** A deep chair of leather. Looks to the front (z) */
const armchair = (shapes: Shapes, color: string, x: number, z: number, turn: number) =>
  shapes.at(x, z, turn, () => {
    shapes.soft(color, [0.7, 0.3, 0.62], [0, 0.1, 0], 0.08);
    shapes.soft(color, [0.7, 0.56, 0.16], [0, 0.18, -0.28], 0.08);
    for (const side of [-0.32, 0.32]) shapes.soft(color, [0.14, 0.44, 0.62], [side, 0.1, 0], 0.06);
  });

/** A bookcase of dark wood with lights in it */
const bookcase = ({ solid, screen }: TRoomShapes, x: number, look: number) => {
  solid.box(WALNUT, [1, 1.27, 0.3], [x, 0.06, 0.25]);
  for (let row = 0; row < 3; row++) {
    const y = 0.14 + row * 0.38;
    solid.box("#3a2920", [0.9, 0.32, 0.02], [x, y, 0.395]);
    screen.box(GLOW, [0.9, 0.02, 0.01], [x, y + 0.31, 0.41]);
    for (let index = 0; index < 5; index++)
      solid.box(
        pick(["#7a3434", "#31495e", "#e4dcc8", "#3f5a46", "#8a6a3a"], look + row * 2 + index),
        [0.075, 0.2 + ((look + index + row) % 3) * 0.03, 0.05],
        [x - 0.38 + index * 0.09 + (row % 2) * 0.3, y, 0.42]
      );
    solid.tube(GOLD, [0.05, 0.14, 0.03], [x + (row % 2 ? -0.3 : 0.28), y, 0.43], 10);
  }
};

/** Where someone leads the company from: a big desk in front of a wall of wood, and leather seats for guests */
const executive = (shapes: TRoomShapes, width: number, look: number, isOn: boolean): TSeat[] => {
  const { solid, screen } = shapes;
  const desk = 2.4;
  // Gold lines between the panels of the wall
  for (let x = 0.6; x < width; x += 0.6) solid.box(GOLD, [0.015, 1.26, 0.01], [x, 0.07, 0.075]);
  bookcase(shapes, desk - 1.35, look);
  bookcase(shapes, desk + 1.35, look + 3);
  // A picture with a light above it
  solid.box(GOLD, [1.2, 0.78, 0.03], [desk, 0.46, 0.1]);
  solid.box("#f3ecdf", [1.12, 0.7, 0.02], [desk, 0.5, 0.11]);
  solid.box("#2f4858", [0.5, 0.42, 0.01], [desk - 0.18, 0.58, 0.125]);
  solid.box(COGNAC, [0.36, 0.3, 0.01], [desk + 0.2, 0.72, 0.13]);
  solid.box(GOLD, [0.2, 0.16, 0.01], [desk + 0.08, 0.6, 0.135]);
  screen.box(GLOW, [0.6, 0.03, 0.05], [desk, 1.28, 0.14]);

  solid.soft(GOLD, [3.5, 0.02, 2.5], [desk, 0.062, 2.3], 0.008);
  solid.soft("#5b2f36", [3.36, 0.024, 2.36], [desk, 0.064, 2.3], 0.01);
  // The desk
  solid.soft(WALNUT, [2.5, 0.09, 1], [desk, 0.63, 1.95], 0.03);
  solid.box(GOLD, [2.44, 0.02, 0.94], [desk, 0.61, 1.95]);
  solid.box(PANEL, [2.1, 0.5, 0.05], [desk, 0.09, 2.28]);
  solid.box(GOLD, [1.7, 0.015, 0.01], [desk, 0.5, 2.31]);
  solid.box(GOLD, [1.7, 0.015, 0.01], [desk, 0.18, 2.31]);
  for (const x of [desk - 1, desk + 1]) solid.box(WALNUT, [0.42, 0.55, 0.86], [x, 0.06, 1.95]);
  solid.soft(LEATHER, [0.9, 0.012, 0.5], [desk, 0.72, 1.82], 0.005);
  laptop(shapes, desk, 1.88, 0, isOn);
  solid.box(GOLD, [0.42, 0.09, 0.05], [desk + 0.1, 0.72, 2.34]);
  solid.box("#fdfdfd", [0.22, 0.02, 0.3], [desk + 0.62, 0.72, 1.85], { turn: 0.15 });
  solid.tube(GOLD, [0.1, 0.02], [desk - 0.95, 0.72, 1.9], 14);
  solid.tube(GOLD, [0.015, 0.3], [desk - 0.95, 0.73, 1.9], 6);
  screen.tube(isOn ? GLOW : "#8d7f66", [0.1, 0.15, 0.17], [desk - 0.95, 1, 1.9], 16);
  // A chair with a high back
  solid.at(desk, 1.12, 0, () => {
    solid.tube(GOLD, [0.28, 0.03], [0, 0.06, 0]);
    solid.tube(GOLD, [0.035, 0.24], [0, 0.08, 0], 8);
    solid.soft(LEATHER, [0.62, 0.14, 0.56], [0, 0.3, 0], 0.06);
    solid.soft(LEATHER, [0.6, 0.86, 0.13], [0, 0.4, -0.27], 0.06, { lean: -0.08 });
    for (const side of [-0.33, 0.33]) solid.soft(LEATHER, [0.09, 0.07, 0.42], [side, 0.56, 0], 0.03);
  });
  armchair(solid, COGNAC, desk - 0.62, 3.05, Math.PI + 0.15);
  armchair(solid, COGNAC, desk + 0.62, 3.05, Math.PI - 0.15);

  // A corner to talk in
  const side = width - 0.62;
  sofa(solid, LEATHER, side, 1.85, -Math.PI / 2, 1.8);
  solid.tube(GOLD, [0.36, 0.02], [side - 0.95, 0.38, 1.85], 28);
  solid.tube("#e9edf0", [0.33, 0.02], [side - 0.95, 0.395, 1.85], 28);
  solid.tube(GOLD, [0.03, 0.32], [side - 0.95, 0.06, 1.85], 8);
  solid.tube(GOLD, [0.2, 0.02], [side - 0.95, 0.06, 1.85]);
  solid.tube(WHITE, [0.04, 0.08], [side - 0.85, 0.415, 1.95], 10);
  window(solid, width - 1.1, 1.5);
  solid.tube(GOLD, [0.15, 0.03], [width - 0.4, 0.06, 0.55]);
  solid.tube(GOLD, [0.018, 1.05], [width - 0.4, 0.06, 0.55], 6);
  screen.tube(isOn ? GLOW : "#8d7f66", [0.13, 0.24, 0.2], [width - 0.4, 1.08, 0.55]);
  // A low cabinet with a globe and glasses
  solid.box(WALNUT, [0.44, 0.55, 1.4], [0.33, 0.06, 2.3]);
  solid.box(DARK_WOOD, [0.48, 0.03, 1.46], [0.33, 0.61, 2.3]);
  solid.tube(GOLD, [0.08, 0.06], [0.33, 0.63, 1.9], 12);
  solid.ball("#4d7f9c", 0.17, [0.33, 0.85, 1.9]);
  solid.tube("#c98b3c", [0.06, 0.16], [0.33, 0.63, 2.4], 10);
  solid.tube(SKY, [0.035, 0.09], [0.33, 0.63, 2.6], 10);
  solid.tube(SKY, [0.035, 0.09], [0.33, 0.63, 2.73], 10);
  plant(solid, 0.45, 3.5, 1.2);
  plant(solid, width - 0.5, 3.25, 1.05);
  return [
    { x: desk, y: 0.42, z: 1.12, turn: 0 },
    { x: desk - 0.62, y: 0.38, z: 3.05, turn: Math.PI },
    { x: desk + 0.62, y: 0.38, z: 3.05, turn: Math.PI },
    { x: side, y: 0.34, z: 1.45, turn: -Math.PI / 2 },
    { x: side, y: 0.34, z: 2.25, turn: -Math.PI / 2 },
    { x: 4, y: 0.06, z: 2.9, turn: -2 },
  ];
};

const OFFICES = { classic, development, creative, sales };

/** The floor of each kind of office. The wall gets the color of the team. */
const FINISHES: Record<TOfficeStyle, TFinish> = {
  classic: { floor: ["#a5a7b2", "#9d9faa"] },
  development: { floor: ["#6c6e7d", "#656775"] },
  creative: { floor: ["#d9bd97", "#cfb18a"], isPlanks: true },
  sales: { floor: ["#8fa3bd", "#869ab5"] },
  executive: { floor: ["#7d5840", "#704e38"], isPlanks: true, paint: PANEL },
};
const MEETING: TFinish = { floor: ["#b08a66", "#a5805d"], isPlanks: true, paint: "#3f6f78" };
const TEAM: TFinish = { floor: ["#a09fb0", "#9897a8"], paint: "#8f86cf" };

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
    style?: TOfficeStyle;
    /** The color of the team */
    color?: string;
  }
): TSeat[] => {
  const { kind, width, depth, isOn, color, style = "classic" } = room;
  const look = lookOf(room.id);
  if (kind === "office") {
    const finish = FINISHES[style];
    shell(shapes, walls, room, { ...finish, paint: finish.paint ?? (color && blend(walls.wall, color, 0.6)) });
    if (style === "executive") return executive(shapes, width, look, isOn);
    return OFFICES[style](shapes, look, isOn, color ?? pick(ACCENTS, look));
  }
  shell(shapes, walls, room, kind === "meeting" ? MEETING : TEAM);
  if (room.isHall) return hall(shapes, width, isOn);
  return kind === "meeting" ? meeting(shapes, width, depth, isOn) : team(shapes, width, look);
};
