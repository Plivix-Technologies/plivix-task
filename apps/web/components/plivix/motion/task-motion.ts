/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { findLast } from "lodash-es";

/**
 * What a person sees when they change a task: its card or row goes to its new place, the others make room, and a
 * finished task gets a tick from which the three planes of the Plivix logo fly out.
 *
 * It works on the page itself and not in React, because a task that gets another status is another component, in
 * another column. Only what is on the screen moves, and nothing waits for it.
 */

/** The same spring as MORPH, for the browser's own animations */
export const SPRING =
  "linear(0, 0.063, 0.213, 0.4, 0.585, 0.744, 0.866, 0.95, 1.001, 1.025, 1.03, 1.024, 1.015, 1.007, 1.002, 1)";
const OUT = "cubic-bezier(0.16, 0.84, 0.3, 1)";
const MOVE_MS = 420;
/** More tasks than this on one screen do not move, so that a slow computer keeps up */
const MOST = 80;
/** React draws the change within a few frames, or the task did not get another place */
const FRAMES = 6;

export const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type TPoint = { x: number; y: number };
type TPlace = { left: number; top: number; width: number; height: number };

// --- Where a dragged task was let go -----------------------------------------------------------------------------

let grabbed: { id: string; x: number; y: number } | null = null;
let dropped: { id: string; left: number; top: number } | null = null;

if (typeof window !== "undefined") {
  window.addEventListener(
    "dragstart",
    (event) => {
      const task = (event.target as Element | null)?.closest?.('[id^="issue-"]');
      const box = task?.getBoundingClientRect();
      grabbed = task && box ? { id: task.id, x: event.clientX - box.left, y: event.clientY - box.top } : null;
    },
    true
  );
  window.addEventListener(
    "drop",
    (event) => {
      if (!grabbed) return;
      const drop = { id: grabbed.id, left: event.clientX - grabbed.x, top: event.clientY - grabbed.y };
      dropped = drop;
      // The change comes at once. A later one starts from the task itself.
      setTimeout(() => dropped === drop && (dropped = null), 100);
    },
    true
  );
  window.addEventListener("dragend", () => (grabbed = null), true);
}

// --- To the new place --------------------------------------------------------------------------------------------

const isOnScreen = ({ left, top, width, height }: TPlace) =>
  width > 0 && left < window.innerWidth && left + width > 0 && top < window.innerHeight && top + height > 0;

/** The cards and rows on the screen. One that stands in two groups has no single place, so it is left out. */
const findTasks = () => {
  const found = new Map<string, HTMLElement>();
  const twice = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>('div[id^="issue-"], a[id^="issue-"]')) {
    if (found.has(element.id)) twice.add(element.id);
    found.set(element.id, element);
  }
  for (const id of twice) found.delete(id);
  return found;
};

const placeOf = (element: Element): TPlace => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

/** A column cuts off what sticks out of it, so a copy makes the way between two columns. */
function copyOf(element: HTMLElement, { left, top, width, height }: TPlace) {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.removeAttribute("id");
  for (const child of copy.querySelectorAll("[id]")) child.removeAttribute("id");
  for (const child of copy.querySelectorAll("[data-task-status]")) child.removeAttribute("data-task-status");
  copy.setAttribute("aria-hidden", "true");
  copy.inert = true;
  // Under an open task, which has 25
  copy.style.cssText = `position:fixed;left:${left}px;top:${top}px;width:${width}px;height:${height}px;margin:0;z-index:24;pointer-events:none`;
  return copy;
}

function fly(element: HTMLElement, from: TPlace, to: TPlace) {
  const copy = copyOf(element, to);
  document.body.append(copy);
  const original = element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: MOVE_MS });
  const flight = copy.animate(
    [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: "none" }],
    { duration: MOVE_MS, easing: SPRING }
  );
  const end = () => {
    copy.remove();
    original.cancel();
  };
  flight.finished.then(end, end);
}

/**
 * Call it right before a task changes. What is on the screen then goes from where it is now to where the change puts
 * it. `isFinished`: the person just finished the task.
 */
export function beforeTaskChange(taskId: string, isFinished: boolean) {
  if (typeof document === "undefined" || document.hidden) return;
  const id = `issue-${taskId}`;
  const isQuiet = isStill();
  const tasks = findTasks();
  const before = new Map<string, TPlace>();
  const element = tasks.get(id);
  if (element) before.set(id, placeOf(element));
  if (!isQuiet && tasks.size <= 1000)
    for (const [key, task] of tasks) {
      if (before.size > MOST) break;
      const place = placeOf(task);
      if (isOnScreen(place)) before.set(key, place);
    }
  const start = before.get(id);
  const from = start && dropped?.id === id ? { ...start, left: dropped.left, top: dropped.top } : start;

  const status = isFinished ? findStatus(taskId) : undefined;
  const copy = isFinished && element && from && isOnScreen(from) ? copyOf(element, from) : undefined;

  let frame = 0;
  const look = () => {
    const now = findTasks();
    const places = [...before.keys()].flatMap((key) => {
      const task = now.get(key);
      return task ? [{ key, task, place: placeOf(task) }] : [];
    });
    const hasMoved = places.length < before.size || places.some(({ key, place }) => isApart(before.get(key), place));
    if (!hasMoved && (frame += 1) < FRAMES) {
      requestAnimationFrame(look);
      return;
    }
    if (!isQuiet && before.size <= MOST)
      for (const { key, task, place } of places) {
        const old = key === id ? from : before.get(key);
        if (!old || !isApart(old, place) || !isOnScreen(place)) continue;
        if (key === id) fly(task, old, place);
        else
          task.animate(
            [{ transform: `translate(${old.left - place.left}px, ${old.top - place.top}px)` }, { transform: "none" }],
            { duration: MOVE_MS, easing: SPRING }
          );
      }
    if (isFinished) finish(taskId, status ?? cornerOf(from), copy);
  };
  requestAnimationFrame(look);
}

const isApart = (one: TPlace | undefined, other: TPlace) =>
  !!one && Math.abs(one.left - other.left) + Math.abs(one.top - other.top) > 2;

// --- Finished ----------------------------------------------------------------------------------------------------

/** The stem, the top and the tail of the logo, as in PlivixLoader */
export const PLANES = {
  box: "688 404 674 1241",
  points: [
    "708,692 1060,901 1060,1624 708,1416",
    "936,424 1342,658 1342,948 936,718",
    "1342,948 1342,1309 1102,1171 1102,1059",
  ],
};
const COLORS = ["#6f5fe2", "#a99bf5", "#46a758", "#f0b400", "#d3cbff", "#2c2163"];
const PIECES = 12;

const svg = (box: string, inside: string, style: string) =>
  `<svg viewBox="${box}" aria-hidden="true" style="position:absolute;overflow:visible;${style}">${inside}</svg>`;

/** Planes of the logo that fly out from a point. `reach`: how far, in pixels. */
export function burst(layer: HTMLElement, x: number, y: number, reach: number, pieces = PIECES) {
  for (let index = 0; index < pieces; index += 1) {
    const size = reach * (0.16 + Math.random() * 0.14);
    const piece = document.createElement("span");
    piece.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size}px;width:${size}px;height:${size * 2}px`;
    piece.innerHTML = svg(
      PLANES.box,
      `<polygon points="${PLANES.points[index % 3]}" fill="${COLORS[index % COLORS.length]}"/>`,
      "inset:0;width:100%;height:100%"
    );
    layer.append(piece);
    const angle = ((index + Math.random() * 0.6) / pieces) * 2 * Math.PI;
    const way = reach * (0.7 + Math.random() * 0.5);
    const to = { x: Math.cos(angle) * way, y: Math.sin(angle) * way };
    const turn = (Math.random() - 0.5) * 540;
    piece.animate(
      [
        { transform: "scale(0)", opacity: 1, easing: OUT },
        {
          transform: `translate(${to.x}px, ${to.y}px) rotate(${turn * 0.7}deg) scale(1)`,
          opacity: 1,
          offset: 0.5,
          easing: "ease-in",
        },
        { transform: `translate(${to.x * 1.1}px, ${to.y + reach * 0.5}px) rotate(${turn}deg) scale(0.4)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 250, fill: "both" }
    );
  }
}

/** A layer over the page for a moment. It is never in the way of the pointer. */
export function openLayer(ms: number) {
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;z-index:60;overflow:hidden;pointer-events:none";
  document.body.append(layer);
  setTimeout(() => layer.remove(), ms);
  return layer;
}

/** The status of the task in its own window comes first, then its row, then its card. */
const findStatus = (taskId: string): TPoint | undefined => {
  const marks = [...document.querySelectorAll(`[data-task-status="${taskId}"]`)];
  const place = findLast(marks.map(placeOf), isOnScreen);
  return place && { x: place.left + Math.min(place.width, 24) / 2, y: place.top + place.height / 2 };
};

/** The corner of a card. A column can stick out of the window. */
const cornerOf = (place: TPlace | undefined): TPoint | undefined =>
  place && isOnScreen(place)
    ? { x: Math.min(place.left + place.width - 14, window.innerWidth - 48), y: place.top + 14 }
    : undefined;

/** A task that went out of sight stays where it was until its tick is seen: `copy`, with its status at `start`. */
function finish(taskId: string, start: TPoint | undefined, copy: HTMLElement | undefined) {
  const isQuiet = isStill();
  const findPoint = () => {
    const card = document.getElementById(`issue-${taskId}`);
    return findStatus(taskId) ?? cornerOf(card ? placeOf(card) : undefined);
  };
  const isInSight = !!findPoint();
  if (!isInSight && copy) {
    copy.style.background = "var(--bg-surface-1)";
    document.body.append(copy);
    const leave = copy.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1100 });
    const remove = () => copy.remove();
    leave.finished.then(remove, remove);
  }
  const draw = () => {
    const point = findPoint() ?? start;
    if (!point) return;
    lastPoint = { ...point, at: performance.now() };
    const layer = openLayer(1500);
    const tick = document.createElement("span");
    tick.style.cssText = `position:absolute;left:${point.x - 13}px;top:${point.y - 13}px;width:26px;height:26px`;
    tick.innerHTML = svg(
      "0 0 26 26",
      '<circle cx="13" cy="13" r="12" fill="#2f9e44"/><path d="M7.5 13.5l3.8 3.8 7.2-8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1" stroke-dasharray="1"/>',
      "inset:0;width:100%;height:100%"
    );
    if (!isQuiet) burst(layer, point.x, point.y, 54);
    layer.append(tick);
    tick.animate(
      isQuiet
        ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
        : [
            { transform: "scale(0)", easing: SPRING },
            { transform: "scale(1)", offset: 0.35 },
            { transform: "scale(1)", opacity: 1, offset: 0.8, easing: "ease-in" },
            { transform: "scale(0.6)", opacity: 0 },
          ],
      { duration: 1100, fill: "both" }
    );
    if (!isQuiet)
      tick
        .querySelector("path")
        ?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 260, delay: 160, fill: "both" });
  };
  // It lands first
  setTimeout(draw, !isQuiet && copy && isInSight ? MOVE_MS * 0.6 : 0);
  for (const listener of listeners) listener(taskId);
}

let lastPoint: (TPoint & { at: number }) | undefined;

/** Where the tick of the last finished task was. Without one, or after a while, it is the middle of the window. */
export const lastTick = (): TPoint =>
  lastPoint && performance.now() - lastPoint.at < 6000
    ? { x: lastPoint.x, y: lastPoint.y }
    : { x: window.innerWidth / 2, y: window.innerHeight / 2 };

/** A paper plane takes a finished task from its tick to `to`, on a curve and with a trail. */
export function sendPlane(to: TPoint, ms: number) {
  const from = lastTick();
  const layer = openLayer(ms + 500);
  const top = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 120 };
  const at = (share: number): TPoint => ({
    x: (1 - share) ** 2 * from.x + 2 * share * (1 - share) * top.x + share ** 2 * to.x,
    y: (1 - share) ** 2 * from.y + 2 * share * (1 - share) * top.y + share ** 2 * to.y,
  });
  const steps = 24;
  const frames = Array.from({ length: steps + 1 }, (_, step) => {
    const share = (step / steps) ** 1.5;
    const [here, next] = [at(share), at(Math.min(share + 0.02, 1.02))];
    const angle = (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI;
    const size = Math.min(step / 5, 1) * (1 - Math.max(step / steps - 0.8, 0) * 2.5);
    return { ...here, transform: `translate(${here.x}px, ${here.y}px) rotate(${angle}deg) scale(${size})` };
  });
  const plane = document.createElement("span");
  plane.style.cssText = "position:absolute;left:-20px;top:-16px;width:40px;height:32px";
  plane.innerHTML = svg(
    "0 0 40 32",
    '<path d="M39 16L2 1l9 15z" fill="#ffd257"/><path d="M39 16L2 31l9-15z" fill="#ff9d14"/><path d="M39 16L11 16l-3 6z" fill="#c96300"/>',
    "inset:0;width:100%;height:100%"
  );
  for (const [index, { x, y }] of frames.entries()) {
    if (index < 3 || index > steps - 2) continue;
    const dot = document.createElement("span");
    const size = 3 + (index % 3) * 2;
    dot.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;background:${index % 2 ? "#ffc93c" : "#a99bf5"};opacity:0`;
    layer.append(dot);
    dot.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "translateY(14px) scale(0.2)" },
      ],
      { duration: 420, delay: (index / steps) * ms, easing: "ease-out" }
    );
  }
  layer.append(plane);
  plane.animate(
    frames.map(({ transform }) => ({ transform })),
    { duration: ms, fill: "both" }
  );
}

const listeners = new Set<(taskId: string) => void>();

/** Calls back each time the person finishes a task. Returns what stops that again. */
export const onTaskFinished = (listener: (taskId: string) => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
