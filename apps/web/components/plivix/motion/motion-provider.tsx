/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { domMax, LazyMotion, MotionConfig } from "motion/react";
import type { Transition } from "motion/react";
import { showOwnArt } from "./art-of-blocks";

showOwnArt();

/** How one thing turns into another: the pill of the bar of tabs, or a card that opens as a task. */
export const MORPH: Transition = { type: "spring", visualDuration: 0.35, bounce: 0.15 };
export const EXIT: Transition = { duration: 0.18, ease: [0.4, 0, 1, 1] };

/** Around the whole app. People who prefer reduced motion see fades only. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={MORPH}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
