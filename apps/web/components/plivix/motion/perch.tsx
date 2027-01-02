/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { cn } from "@plane/utils";
import { Mascot } from "./mascot";
import type { TMood } from "./mascot";
import { play } from "./sounds";
import { isStill } from "./task-motion";

const LAND = "cubic-bezier(0.3, 1.3, 0.5, 1)";

type TTrick = { part: string; frames: Keyframe[]; ms: number };

/** What Plix does when it is clicked, one after the other. The last one is a trip around the page. */
const TRICKS: TTrick[] = [
  {
    part: ".plix-body",
    ms: 520,
    frames: [
      { transform: "none" },
      { transform: "scale(1.07, 0.86)", offset: 0.2, easing: "ease-out" },
      { transform: "translateY(-30px) rotate(-6deg)", offset: 0.55, easing: "ease-in" },
      { transform: "scale(1.06, 0.9)", offset: 0.85 },
      { transform: "none" },
    ],
  },
  {
    part: ".plix-head",
    ms: 640,
    frames: [
      { transform: "none" },
      { transform: "translate(10px, 34px) rotate(58deg)", offset: 0.2 },
      { transform: "translate(6px, 20px) rotate(40deg)", offset: 0.38 },
      { transform: "translate(10px, 34px) rotate(58deg)", offset: 0.55 },
      { transform: "none", offset: 0.8 },
      { transform: "none" },
    ],
  },
  {
    part: ".plix-body",
    ms: 760,
    frames: [
      { transform: "none", transformOrigin: "84px 74px" },
      { transform: "translateY(6px) scale(1.06, 0.88)", transformOrigin: "84px 74px", offset: 0.16 },
      { transform: "translateY(-44px) rotate(-200deg)", transformOrigin: "84px 74px", offset: 0.55 },
      { transform: "rotate(-360deg)", transformOrigin: "84px 74px", offset: 0.9, easing: LAND },
      { transform: "rotate(-360deg)", transformOrigin: "84px 74px" },
    ],
  },
  {
    part: ".plix-body",
    ms: 480,
    frames: [0, -5, 5, -5, 5, -4, 3, 0].map((turn) => ({ transform: `rotate(${turn}deg)` })),
  },
];

type Props = { mood?: TMood; hasCrown?: boolean; className?: string };

/** Plix as a pet: its eye follows the pointer, and a click gets a trick out of it. */
export function Perch({ mood = "stand", hasCrown, className }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  const clicks = useRef(0);
  const [isAway, setIsAway] = useState(false);
  const [isAwake, setIsAwake] = useState(false);

  useEffect(() => {
    let frame = 0;
    const look = ({ clientX, clientY }: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = ref.current?.getBoundingClientRect();
        if (!box?.width) return;
        const way = { x: clientX - box.left - box.width * 0.68, y: clientY - box.top - box.height * 0.36 };
        const far = Math.max(Math.hypot(way.x, way.y), 60);
        ref.current?.style.setProperty("--gaze", `${(way.x / far) * 3}px ${(way.y / far) * 3}px`);
      });
    };
    window.addEventListener("pointermove", look, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", look);
    };
  }, []);

  const flyAround = async () => {
    const button = ref.current;
    const box = button?.getBoundingClientRect();
    if (!button || !box) return;
    setIsAway(true);
    const out = window.innerWidth - box.left + 40;
    await button.animate(
      [
        { transform: "none", easing: "ease-in" },
        { transform: `translate(${out * 0.35}px, -46px) rotate(-10deg)`, offset: 0.45 },
        { transform: `translate(${out}px, -${box.top + 60}px) rotate(-18deg)` },
      ],
      { duration: 950, fill: "forwards" }
    ).finished;
    const back = button.animate(
      [
        { transform: `translate(-${box.right + 60}px, -${Math.min(box.top, 120)}px) rotate(8deg)`, easing: "linear" },
        { transform: "translate(-60px, -34px) rotate(2deg)", offset: 0.8, easing: "ease-out" },
        { transform: "none" },
      ],
      { duration: 1500, fill: "forwards" }
    );
    await back.finished;
    for (const animation of button.getAnimations()) animation.cancel();
    setIsAway(false);
  };

  const doTrick = () => {
    if (isAway) return;
    play("chirp", clicks.current);
    if (mood === "rest" && !isAwake) {
      setIsAwake(true);
      return;
    }
    const turn = clicks.current % (TRICKS.length + 1);
    clicks.current += 1;
    if (isStill()) return;
    const trick = TRICKS[turn];
    if (!trick) {
      // The page is left while it flies, or the animation is taken away
      flyAround().catch(() => setIsAway(false));
      return;
    }
    const part = ref.current?.querySelector(trick.part);
    part?.animate(trick.frames, { duration: trick.ms, easing: "ease-in-out" });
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
      <Mascot mood={isAway ? "fly" : isAwake ? "stand" : mood} hasCrown={hasCrown} className="h-full" />
    </button>
  );
}
