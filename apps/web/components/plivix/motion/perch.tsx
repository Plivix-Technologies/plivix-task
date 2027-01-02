/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useRef, useState } from "react";
import { cn } from "@plane/utils";
import { PlixActor } from "./plix/actor";
import type { TActor } from "./plix/actor";
import type { TClipName } from "./plix/clips";
import { play } from "./sounds";
import { isStill } from "./task-motion";

/** What Plix does when it is clicked, one after the other. After the last one it is off for a trip around the page. */
const TRICKS: TClipName[] = ["cheer", "spin", "peck", "dance"];

type Props = { isNight?: boolean; hasCrown?: boolean; className?: string };

/** Plix as a pet: it follows the pointer with its head, and a click gets a trick out of it. */
export function Perch({ isNight, hasCrown, className }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const actor = useRef<TActor>(null);
  const clicks = useRef(0);
  const [isAway, setIsAway] = useState(false);
  const [isAwake, setIsAwake] = useState(!isNight);

  const flyAround = async () => {
    const button = ref.current;
    const box = button?.getBoundingClientRect();
    if (!button || !box) return;
    setIsAway(true);
    actor.current?.play("fly");
    const out = window.innerWidth - box.left + 60;
    await button.animate(
      [
        { transform: "none", easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: `translate(${out * 0.3}px, -20px) rotate(-4deg)`, offset: 0.4 },
        { transform: `translate(${out}px, -${box.top + 40}px) rotate(-16deg)` },
      ],
      { duration: 1050, fill: "forwards" }
    ).finished;
    const back = button.animate(
      [
        { transform: `translate(-${box.right + 60}px, -${Math.min(box.top, 140)}px) rotate(10deg)` },
        { transform: `translate(-${box.right * 0.45}px, 10px) rotate(-2deg)`, offset: 0.5 },
        { transform: "translate(-30px, -52px) rotate(-8deg)", offset: 0.86, easing: "ease-in" },
        { transform: "none" },
      ],
      { duration: 1900, fill: "forwards" }
    );
    await back.finished;
    for (const animation of button.getAnimations()) animation.cancel();
    setIsAway(false);
    play("thump");
    actor.current?.play("cheer");
  };

  const doTrick = () => {
    if (isAway) return;
    play("chirp", clicks.current);
    if (!isAwake) {
      setIsAwake(true);
      actor.current?.play("startle");
      return;
    }
    const trick = TRICKS[clicks.current % (TRICKS.length + 1)];
    clicks.current += 1;
    if (isStill()) return;
    if (trick) actor.current?.play(trick);
    // The page is left while it flies, or the animation is taken away
    else flyAround().catch(() => setIsAway(false));
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label="Play with Plix"
      onClick={doTrick}
      className={cn(
        "plivix-perch relative cursor-pointer rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-accent-strong",
        isAway && "z-[58]",
        className
      )}
    >
      <PlixActor
        ref={actor}
        base={isAwake ? "idle" : "sleep"}
        first={isAwake ? "hello" : undefined}
        hasCrown={hasCrown}
        isCurious
        className="h-full"
      />
    </button>
  );
}
