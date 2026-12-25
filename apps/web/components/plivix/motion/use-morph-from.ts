/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useLayoutEffect } from "react";
import type { RefObject } from "react";

/** The same spring as MORPH, for the browser's own animations */
const SPRING =
  "linear(0, 0.063, 0.213, 0.4, 0.585, 0.744, 0.866, 0.95, 1.001, 1.025, 1.03, 1.024, 1.015, 1.007, 1.002, 1)";

/** A window grows out of the card that opened it. Without that card on the screen, it fades in. */
export const useMorphFrom = (ref: RefObject<HTMLElement | null>, cardId: string, isEnabled: boolean) => {
  useLayoutEffect(() => {
    const target = ref.current;
    if (!isEnabled || !target) return;
    const card = document.getElementById(cardId)?.getBoundingClientRect();
    const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isStill || !card?.width) {
      target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      return;
    }
    const to = target.getBoundingClientRect();
    const start = `translate(${card.left - to.left}px, ${card.top - to.top}px) scale(${card.width / to.width}, ${card.height / to.height})`;
    const origin = { transformOrigin: "0 0" };
    target.animate(
      [
        { ...origin, transform: start },
        { ...origin, transform: "none" },
      ],
      {
        duration: 450,
        easing: SPRING,
      }
    );
    target.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
    // Only when the window opens, not when it goes on to another task
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};
