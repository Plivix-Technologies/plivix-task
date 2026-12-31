/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/**
 * Refreshing an installed app, which has no browser bar with a button for it: a button in the top bar, and on touch
 * screens pulling the page down. Plivix Tasks, Plivix Monitor and PlivixERP have the same file.
 */

/** One turn of the icon. A refresh always ends on a whole turn, so it is seen and does not jump. */
export const TURN_MS = 700;
/** Without an answer for this long there is no internet worth waiting for */
const GIVE_UP_MS = 15_000;

const listeners = new Set<() => void>();
let running: Promise<boolean> | null = null;

export const isRefreshing = () => running !== null;
export const onRefreshing = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Does the work once, however often it is asked for meanwhile. False when it did not succeed. */
export function refreshOnce(work: () => Promise<unknown>): Promise<boolean> {
  if (running) return running;
  const start = Date.now();
  const run = async () => {
    const isDone = await Promise.race([
      work().then(
        () => true,
        () => false
      ),
      wait(GIVE_UP_MS).then(() => false),
    ]);
    await wait(TURN_MS - ((Date.now() - start) % TURN_MS));
    running = null;
    listeners.forEach((listener) => listener());
    return isDone;
  };
  running = run();
  listeners.forEach((listener) => listener());
  return running;
}

export const isInstalledApp = () =>
  window.matchMedia("(display-mode: standalone), (display-mode: window-controls-overlay)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** How far the circle has to come down before letting go refreshes */
const READY = 64;
const FURTHEST = 88;
const SIZE = 40;
/** The finger has to move this far before it is clear where it goes */
const SLOP = 6;

/** Moving the cursor and selecting text, but only where the person is typing: a task's description fills its page */
const TEXT = 'input, textarea, [contenteditable="true"]';
const OWN_TOUCH =
  'select, [role="menu"], [role="listbox"], [role="slider"], [role="separator"], nav[aria-label="Main"], header, canvas, iframe, [data-no-pull]';
const WINDOW = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** Nothing under the finger can scroll up any more */
function isAtTop(touched: Element): boolean {
  for (let el: Element | null = touched; el; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
    // A chat starts at its end, where it says 0 as well
    if (el.scrollHeight > el.clientHeight && getComputedStyle(el).flexDirection === "column-reverse") return false;
  }
  return true;
}

function drawCircle(top: number, className: string) {
  const area = document.createElement("div");
  area.setAttribute("aria-hidden", "true");
  area.style.cssText = `position:fixed;inset:${top}px 0 auto;height:${FURTHEST + 24}px;overflow:hidden;pointer-events:none;z-index:35`;
  const circle = document.createElement("div");
  circle.className = className;
  circle.style.cssText = `display:grid;place-items:center;width:${SIZE}px;height:${SIZE}px;margin:0 auto;border-radius:50%;box-shadow:0 1px 2px rgb(28 23 54/.12),0 4px 14px rgb(28 23 54/.2);will-change:transform`;
  circle.innerHTML =
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20.4879 15C19.2524 18.4956 15.9187 21 12 21C7.02943 21 3 16.9706 3 12C3 7.02943 7.02943 3 12 3C15.7292 3 18.9286 5.26806 20.2941 8.5"/><path d="M15 9H18C19.4142 9 20.1213 9 20.5607 8.56066C21 8.12132 21 7.41421 21 6V3"/></svg>';
  area.append(circle);
  document.body.append(area);
  const icon = circle.firstElementChild as SVGElement;
  const place = (y: number, opacity: number) => {
    circle.style.transform = `translateY(${y - SIZE}px)`;
    circle.style.opacity = String(opacity);
  };
  place(0, 0);
  return {
    pull(y: number) {
      place(y, Math.min(1, y / (READY * 0.6)));
      icon.style.transform = `rotate(${(y / READY) * 270}deg)`;
    },
    spin() {
      circle.style.transition = "transform .25s cubic-bezier(.2,.9,.3,1)";
      place(SIZE + 14, 1);
      icon.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: TURN_MS, iterations: Infinity });
    },
    leave() {
      circle.style.transition = "transform .2s ease-in, opacity .2s ease-in";
      place(0, 0);
      setTimeout(() => area.remove(), 220);
    },
  };
}

type PullOptions = {
  refresh: () => Promise<unknown>;
  /** The colours of the circle */
  className: string;
  /** Where the page starts, under the top bar */
  top: () => number;
};

/** Lets the person pull a page down to refresh it. Returns what stops that again. */
export function watchPull({ refresh, className, top }: PullOptions): () => void {
  let start: { x: number; y: number } | null = null;
  let circle: ReturnType<typeof drawCircle> | null = null;
  let y = 0;

  const stop = () => {
    start = null;
    circle?.leave();
    circle = null;
    y = 0;
  };
  const onStart = (event: TouchEvent) => {
    if (circle) return stop();
    const touched = event.target;
    const [finger, second] = event.touches;
    const isOurs =
      finger &&
      !second &&
      !isRefreshing() &&
      touched instanceof Element &&
      !touched.closest(OWN_TOUCH) &&
      !touched.closest(TEXT)?.contains(document.activeElement) &&
      !document.querySelector(WINDOW) &&
      isAtTop(touched);
    start = isOurs ? { x: finger.clientX, y: finger.clientY } : null;
  };
  const onMove = (event: TouchEvent) => {
    const [finger, second] = event.touches;
    if (!start || !finger) return;
    const byX = finger.clientX - start.x;
    const byY = finger.clientY - start.y;
    if (!circle) {
      if (Math.max(Math.abs(byX), Math.abs(byY)) < SLOP) return;
      if (byY <= Math.abs(byX) || second) {
        start = null;
        return;
      }
      circle = drawCircle(top(), className);
    }
    // The page itself stays where it is
    if (event.cancelable) event.preventDefault();
    const wasReady = y >= READY;
    // It gets heavier the further it goes
    y = FURTHEST * (1 - Math.exp(-Math.max(0, byY - SLOP) / 110));
    circle.pull(y);
    if (y >= READY && !wasReady) navigator.vibrate?.(8);
  };
  const onEnd = () => {
    if (!circle || y < READY) return stop();
    const spinning = circle;
    circle = null;
    start = null;
    y = 0;
    spinning.spin();
    void refresh().finally(() => spinning.leave());
  };

  document.addEventListener("touchstart", onStart, { passive: true });
  document.addEventListener("touchmove", onMove, { passive: false });
  document.addEventListener("touchend", onEnd);
  document.addEventListener("touchcancel", stop);
  // Holding a card to move it
  document.addEventListener("dragstart", stop);
  return () => {
    stop();
    document.removeEventListener("touchstart", onStart);
    document.removeEventListener("touchmove", onMove);
    document.removeEventListener("touchend", onEnd);
    document.removeEventListener("touchcancel", stop);
    document.removeEventListener("dragstart", stop);
  };
}
