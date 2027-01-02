/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import * as m from "motion/react-m";
import { cn } from "@plane/utils";
import { PlixActor } from "./plix/actor";
import { BEATS, drawFeast } from "./plix/feast-scene";
import { play } from "./sounds";
import type { TDayNumbers } from "./streak";
import { isStill, lastTick } from "./task-motion";

const BOUNCE = { type: "spring", visualDuration: 0.4, bounce: 0.5 } as const;
/** The days of the week come one after the other. */
const EACH_DAY = 0.09;
const WEEK_AT = BEATS.tells + 0.35;

const Tick = () => (
  <svg
    viewBox="0 0 16 16"
    className="size-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 8.5l3 3 6-7" />
  </svg>
);

type Props = { numbers: TDayNumbers; onClose: () => void };

/** The feast of the day, over the whole window. The button and the Escape key close it at any time. */
export function FeastShow({ numbers: { streak, finished, week }, onClose }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [isQuiet] = useState(isStill);

  useEffect(() => {
    const before = document.activeElement;
    button.current?.focus({ preventScroll: true });
    return () => void (before instanceof HTMLElement && before.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || isQuiet) return;
    element.style.backgroundColor = "";
    const style = getComputedStyle(element);
    const look = {
      streak,
      from: lastTick(),
      surface: style.backgroundColor,
      grey: style.color,
      font: style.fontFamily,
    };
    const size = { width: 0, height: 0 };
    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      size.width = window.innerWidth;
      size.height = window.innerHeight;
      element.width = size.width * ratio;
      element.height = size.height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    fit();
    // The colour is only read from it. Until the feast covers the page, the page is seen.
    element.style.backgroundColor = "transparent";
    const start = performance.now();
    let frame = requestAnimationFrame(function draw(now) {
      context.clearRect(0, 0, size.width, size.height);
      drawFeast(context, { ...look, ...size }, Math.max((now - start) / 1000, 0));
      frame = requestAnimationFrame(draw);
    });
    const sounds = [
      setTimeout(() => play("thump"), BEATS.lands * 1000),
      setTimeout(() => play("rise"), BEATS.crouches * 1000),
      setTimeout(() => play("bloom"), BEATS.unfolds * 1000),
      ...week.flatMap(({ hasFinished }, index) =>
        hasFinished ? [setTimeout(() => play("tick", index), (WEEK_AT + index * EACH_DAY) * 1000)] : []
      ),
    ];
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(frame);
      for (const sound of sounds) clearTimeout(sound);
      window.removeEventListener("resize", fit);
    };
  }, [isQuiet, streak, week]);

  const delay = (seconds: number) => (isQuiet ? 0 : seconds);
  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label="Today is done"
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
      onKeyDown={(event) => {
        // The page under it does not get the keys
        event.stopPropagation();
        if (event.key === "Escape") onClose();
        if (event.key === "Tab") event.preventDefault();
      }}
      className={cn("pointer-events-auto absolute inset-0 overflow-hidden", isQuiet && "bg-[#4a38c4]")}
    >
      {isQuiet ? (
        <div className="absolute inset-x-0 top-[12%] flex flex-col items-center text-white">
          <PlixActor base="cheer" hasCrown className="h-[28vh]" />
          <span className="font-extrabold mt-6 text-[5rem] leading-none">{streak}</span>
          <span className="mt-2 text-h5-semibold">day streak</span>
        </div>
      ) : (
        <canvas
          ref={canvas}
          aria-hidden="true"
          className="absolute inset-0 size-full bg-surface-1 font-heading text-[#cfcbdc] dark:text-[#4b475c]"
        />
      )}
      <div className="absolute inset-x-0 bottom-[max(5vh,env(safe-area-inset-bottom))] flex flex-col items-center px-6 text-center text-white">
        {!isQuiet && <span className="sr-only">{streak} day streak</span>}
        <m.h2
          initial={{ opacity: 0, y: 30, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...BOUNCE, delay: delay(BEATS.tells) }}
          className="text-h3-semibold"
        >
          Today is done!
        </m.h2>
        <m.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BOUNCE, delay: delay(BEATS.tells + 0.12) }}
          className="mt-1 text-body-md-medium text-[#d9d2ff]"
        >
          {finished === 1 ? "You finished 1 task." : `You finished ${finished} tasks.`} Nothing else is due.
        </m.p>
        <div aria-hidden="true" className="mt-5 flex gap-2.5 [@media(max-height:719px)]:hidden">
          {week.map(({ date, hasFinished }, index) => (
            <span key={date.toISOString()} className="flex flex-col items-center gap-1.5">
              <m.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: delay(WEEK_AT - 0.15) }}
                className="text-caption-md-medium text-[#d9d2ff]"
              >
                {format(date, "EEEEE")}
              </m.span>
              <m.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ ...BOUNCE, delay: delay(WEEK_AT + index * EACH_DAY) }}
                className={cn(
                  "grid size-9 place-items-center rounded-full",
                  hasFinished ? "bg-[#ffb31a] text-[#5b2c00]" : "bg-white/15"
                )}
              >
                {hasFinished && <Tick />}
              </m.span>
            </span>
          ))}
        </div>
        <m.button
          ref={button}
          type="button"
          onClick={onClose}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...BOUNCE, delay: delay(BEATS.rests - 0.3) }}
          className="mt-6 h-12 w-full max-w-72 rounded-2xl border-b-4 border-[#c9bfff] bg-white text-body-md-semibold text-[#3a2a9c] outline-none focus-visible:ring-4 focus-visible:ring-white/40 active:translate-y-0.5 active:border-b-2"
        >
          Continue
        </m.button>
      </div>
    </m.div>
  );
}
