/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { Ref } from "react";
import { cn } from "@plane/utils";
import { isStill } from "../task-motion";
import { CLIPS, between, poseOf } from "./clips";
import type { TClipName } from "./clips";
import { STAND, drawPlix } from "./model";
import type { TPaper, TPose, TShape } from "./model";

/** Pixels of the drawing for one unit of Plix */
const SCALE = 60;
/** One clip flows into the next in this time, in seconds */
const FLOW = 0.12;

const toPath = (points: TShape["points"], isLine: boolean) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}${isLine ? "" : "Z"}`;

/** Puts the shapes into a group. Its paths are used again in each frame. */
function fillGroup(group: SVGGElement, shapes: TShape[]) {
  while (group.childNodes.length < shapes.length)
    group.append(document.createElementNS("http://www.w3.org/2000/svg", "path"));
  while (group.childNodes.length > shapes.length) group.lastChild?.remove();
  for (const [index, { points, fill, line }] of shapes.entries()) {
    const path = group.childNodes[index] as SVGPathElement;
    path.setAttribute("d", toPath(points, line !== undefined));
    path.setAttribute("fill", line === undefined ? fill : "none");
    path.setAttribute("stroke", fill);
    path.setAttribute("stroke-width", (line ?? 0.5).toFixed(1));
  }
}

export type TActor = {
  /** Plays a clip once, or stays in it if it is a loop. Then Plix goes back to what it does. */
  play: (name: TClipName) => void;
};

export type TActorProps = {
  /** What Plix does all the time */
  base?: TClipName;
  /** What it does first */
  first?: TClipName;
  paper?: TPaper;
  hasCrown?: boolean;
  /** Plix looks at the pointer. */
  isCurious?: boolean;
  /** So that two of them do not move as one, in seconds */
  late?: number;
  ref?: Ref<TActor>;
};

/** Plix inside a picture. It stands on the point (0, 0), and is about 145 high and 110 wide with the wings down. */
export function PlixInPicture({
  base = "idle",
  first,
  paper = "violet",
  hasCrown = false,
  isCurious = false,
  late = 0,
  ref,
}: TActorProps) {
  const group = useRef<SVGGElement>(null);
  const clip = useRef<{ name: TClipName; start: number; from?: TPose; isOnce: boolean } | null>(null);
  const last = useRef<TPose>(STAND);
  const props = useRef({ base, paper, hasCrown });
  const show = useRef<() => void>(undefined);
  const opening = useRef(first);

  useLayoutEffect(() => {
    props.current = { base, paper, hasCrown };
    show.current?.();
  }, [base, paper, hasCrown]);

  useImperativeHandle(ref, () => ({
    play: (name) => {
      if (isStill()) return;
      clip.current = { name, start: performance.now(), from: last.current, isOnce: !CLIPS[name].isLoop };
    },
  }));

  useLayoutEffect(() => {
    const element = group.current;
    if (!element) return;
    const draw = (pose: TPose) => {
      const { paper: coat, hasCrown: isWinner } = props.current;
      last.current = pose;
      fillGroup(element, drawPlix(isWinner ? { ...pose, crown: 1, crestFan: 0.5 } : pose, SCALE, coat));
    };
    const drawStill = () => draw(poseOf(props.current.base, CLIPS[props.current.base].still));
    drawStill();
    if (isStill()) {
      show.current = drawStill;
      return () => void (show.current = undefined);
    }

    const began = performance.now() - late * 1000;
    clip.current = {
      name: opening.current ?? props.current.base,
      start: opening.current ? performance.now() : began,
      isOnce: !!opening.current,
    };
    const gaze = { x: 0, y: 0, toX: 0, toY: 0, until: 0 };
    let frame = 0;
    let before = performance.now();

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const playing = clip.current;
      if (!playing) return;
      const time = (now - playing.start) / 1000;
      if (playing.isOnce && time >= CLIPS[playing.name].length) {
        clip.current = { name: props.current.base, start: now, from: last.current, isOnce: false };
        return;
      }
      let pose = poseOf(playing.name, Math.max(time, 0));
      if (playing.from && time < FLOW) pose = between(playing.from, pose, time / FLOW);

      // The head follows the pointer as if it had a weight, and the eyes are there before it
      const step = Math.min((now - before) / 1000, 0.05);
      before = now;
      const isLooking = isCurious && playing.name === "idle" && now < gaze.until;
      gaze.x += ((isLooking ? gaze.toX : 0) - gaze.x) * Math.min(step * 9, 1);
      gaze.y += ((isLooking ? gaze.toY : 0) - gaze.y) * Math.min(step * 9, 1);
      if (isLooking) {
        pose.headYaw = gaze.x * 34;
        pose.headPitch += -gaze.y * 16;
        pose.headRoll += gaze.x * 5;
        pose.lookX = gaze.toX;
        pose.lookY = gaze.toY;
      }
      draw(pose);
    };

    const follow = ({ clientX, clientY }: PointerEvent) => {
      const box = element.getBoundingClientRect();
      if (!box.width) return;
      const way = { x: clientX - box.left - box.width / 2, y: box.top + box.height * 0.4 - clientY };
      const far = Math.max(Math.hypot(way.x, way.y), box.height * 0.9);
      gaze.toX = way.x / far;
      gaze.toY = way.y / far;
      gaze.until = performance.now() + 2500;
    };

    // It moves only while it can be seen
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(tick);
    });
    seen.observe(element.ownerSVGElement ?? element);
    if (isCurious) window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
      window.removeEventListener("pointermove", follow);
    };
  }, [isCurious, late]);

  // A change of what it does all the time
  useEffect(() => {
    const playing = clip.current;
    if (playing && !playing.isOnce && playing.name !== base)
      clip.current = { name: base, start: performance.now(), from: last.current, isOnce: false };
  }, [base]);

  return <g ref={group} strokeLinejoin="round" strokeLinecap="round" />;
}

/** Plix alone. Set the size with a height class. Jumps and wings go over its box. */
export function PlixActor({ className, ...actor }: TActorProps & { className?: string }) {
  return (
    <svg viewBox="-62 -148 124 152" aria-hidden="true" className={cn("w-auto shrink-0 overflow-visible", className)}>
      <PlixInPicture {...actor} />
    </svg>
  );
}
