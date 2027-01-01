/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { BufferGeometry } from "three";
import { BoxGeometry, Color, CylinderGeometry, Float32BufferAttribute, Matrix4, SphereGeometry } from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type TTurn = { turn?: number; lean?: number };

/** Collects simple shapes with a color each, and makes one mesh of them, so that a whole room is drawn at once */
export class Shapes {
  private parts: BufferGeometry[] = [];
  private origin = new Matrix4();

  /** Runs `draw` with its zero point at a place on the floor, turned around the upright axis */
  at(x: number, z: number, turn: number, draw: () => void) {
    const before = this.origin;
    this.origin = before
      .clone()
      .multiply(new Matrix4().makeTranslation(x, 0, z))
      .multiply(new Matrix4().makeRotationY(turn));
    draw();
    this.origin = before;
  }

  private add(
    source: BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    { turn = 0, lean = 0 }: TTurn = {}
  ) {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute("uv");
    geometry.applyMatrix4(new Matrix4().makeRotationX(lean));
    geometry.applyMatrix4(new Matrix4().makeRotationY(turn));
    geometry.applyMatrix4(new Matrix4().makeTranslation(x, y, z));
    geometry.applyMatrix4(this.origin);
    const { r, g, b } = new Color(color);
    const count = geometry.getAttribute("position").count;
    geometry.setAttribute(
      "color",
      new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3)
    );
    this.parts.push(geometry);
  }

  /** A block. x and z are its middle, y is its underside. */
  box(color: string, [width, height, depth]: number[], [x, y, z]: number[], turn?: TTurn) {
    this.add(new BoxGeometry(width, height, depth), color, x!, y! + height! / 2, z!, turn);
  }

  /** A block with soft edges, for furniture */
  soft(color: string, [width, height, depth]: number[], [x, y, z]: number[], radius = 0.05, turn?: TTurn) {
    const most = Math.min(width!, height!, depth!) / 2 - 0.001;
    this.add(
      // Only big soft things need more than one step for their edges
      new RoundedBoxGeometry(width, height, depth, radius >= 0.08 ? 2 : 1, Math.min(radius, most)),
      color,
      x!,
      y! + height! / 2,
      z!,
      turn
    );
  }

  /** A round post or disc. `top` and `bottom` are radiuses. */
  tube(color: string, [top, height, bottom = top]: number[], [x, y, z]: number[], sides = 20) {
    this.add(new CylinderGeometry(top, bottom, height, sides), color, x!, y! + height! / 2, z!);
  }

  ball(color: string, radius: number, [x, y, z]: number[], squash = 1) {
    const geometry = new SphereGeometry(radius, 14, 10);
    geometry.scale(1, squash, 1);
    this.add(geometry, color, x!, y!, z!);
  }

  /** Undefined when nothing was drawn */
  build(): BufferGeometry | undefined {
    if (!this.parts.length) return undefined;
    const merged = mergeGeometries(this.parts);
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    return merged;
  }
}

/** A color between two others. `share` is how much of the second one is in it. */
export const blend = (from: string, to: string, share: number) =>
  `#${new Color(from).lerp(new Color(to), share).getHexString()}`;
