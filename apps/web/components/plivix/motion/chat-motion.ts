/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { play } from "./sounds";
import { isStill, openLayer } from "./task-motion";

const pointer = { x: 0, y: 0 };
if (typeof window !== "undefined")
  window.addEventListener("pointerdown", ({ clientX, clientY }) => Object.assign(pointer, { x: clientX, y: clientY }), {
    capture: true,
    passive: true,
  });

const put = (layer: HTMLElement, x: number, y: number, size: number) => {
  const piece = document.createElement("span");
  piece.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;font-size:${size * 0.8}px;line-height:${size}px;text-align:center`;
  layer.append(piece);
  return piece;
};

/** The emoji of a reaction rises from where the person clicked, with a few small ones around it. */
export const throwEmoji = (emoji: string) => {
  play("pop");
  if (isStill() || (!pointer.x && !pointer.y)) return;
  const layer = openLayer(1300);
  for (let index = 0; index < 6; index += 1) {
    const isMain = index === 5;
    const piece = put(layer, pointer.x, pointer.y, isMain ? 44 : 16 + Math.random() * 10);
    piece.textContent = emoji;
    const side = isMain ? 0 : (index - 2) * 22 + (Math.random() - 0.5) * 14;
    const up = isMain ? -64 : -46 - Math.random() * 60;
    const lean = isMain ? -10 : side * 0.9;
    piece.animate(
      [
        { transform: "scale(0.2)", opacity: 1, easing: "cubic-bezier(0.16, 0.84, 0.3, 1)" },
        {
          transform: `translate(${side}px, ${up}px) rotate(${lean}deg) scale(1)`,
          opacity: 1,
          offset: 0.45,
          easing: "ease-in",
        },
        { transform: `translate(${side * 1.25}px, ${up - 18}px) rotate(${-lean}deg) scale(0.8)`, opacity: 0 },
      ],
      { duration: isMain ? 950 : 750 + Math.random() * 300, delay: isMain ? 0 : 40 + index * 22, fill: "both" }
    );
  }
};

const PLANE =
  '<svg viewBox="0 0 40 32" width="100%" height="100%"><path d="M2 14L38 2 16 19z" fill="#a99bf5"/><path d="M16 19L38 2 27 27z" fill="#6a59e0"/><path d="M13 17.500L16 30 20 21 38 2z" fill="#33268a"/></svg>';

/** A message leaves the field as a paper plane. `from`: the field. */
export const throwPlane = (from: Element | null) => {
  play("send");
  const box = from?.getBoundingClientRect();
  if (!box?.width || isStill()) return;
  const plane = put(openLayer(900), box.right - 28, box.bottom - 24, 30);
  plane.innerHTML = PLANE;
  plane.animate(
    [
      { transform: "rotate(8deg) scale(0.5)", opacity: 0 },
      { transform: "translate(-8px, 5px) rotate(4deg) scale(1)", opacity: 1, offset: 0.2, easing: "ease-in" },
      { transform: "translate(40px, -120px) rotate(-26deg) scale(0.9)", opacity: 1, offset: 0.65 },
      { transform: "translate(130px, -260px) rotate(-38deg) scale(0.6)", opacity: 0 },
    ],
    { duration: 720, fill: "both" }
  );
};
