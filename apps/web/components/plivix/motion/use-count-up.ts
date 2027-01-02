/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { animate } from "motion/react";
import { isStill } from "./task-motion";

/** A number that runs to its value when it appears, and from the old to the new one when it changes. */
export const useCountUp = (value: number) => {
  const shown = useRef(0);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (shown.current === value) return;
    const controls = animate(shown.current, value, {
      duration: isStill() ? 0 : 0.7,
      ease: [0.16, 0.84, 0.3, 1],
      onUpdate: (now) => {
        shown.current = now;
        setCount(Math.round(now));
      },
    });
    return () => controls.stop();
  }, [value]);
  return count;
};

export function CountUp({ value }: { value: number }) {
  return useCountUp(value).toLocaleString();
}
