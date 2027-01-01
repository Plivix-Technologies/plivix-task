/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useSyncExternalStore } from "react";
import { isInstalledApp } from "../live/refresh";

/** Chrome's own event, which TypeScript does not know: it lets a page ask to install the app. */
type InstallPromptEvent = Event & { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> };

let installPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const setInstallPrompt = (event: InstallPromptEvent | null) => {
  installPrompt = event;
  listeners.forEach((listener) => listener());
};

/** What is left of the screen is this much smaller when a keyboard is open, and not when a bar of Safari comes or goes */
const KEYBOARD = 150;

/**
 * An iPhone neither resizes the page for its keyboard, nor leaves the size of the page alone: it zooms into small fields
 * and pushes the whole page up. This gives the page the height that can be seen. People can still zoom with two fingers.
 */
const fitKeyboard = () => {
  const screen = window.visualViewport;
  if (!isAppleTouch() || !screen) return;
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (viewport && !viewport.content.includes("maximum-scale")) viewport.content += ", maximum-scale=1";
  const root = document.documentElement;
  const fit = () => {
    // Zoomed in by hand
    if (screen.scale > 1.01) return;
    const isOpen = window.innerHeight - screen.height > KEYBOARD;
    const wasOpen = root.classList.contains("plivix-keyboard");
    root.classList.toggle("plivix-keyboard", isOpen);
    root.style.setProperty("--plivix-visible-height", `${Math.round(screen.height)}px`);
    if (!isOpen || !document.querySelector(".plivix-phone-frame")?.contains(document.activeElement)) return;
    window.scrollTo(0, 0);
    if (!wasOpen) requestAnimationFrame(() => document.activeElement?.scrollIntoView({ block: "nearest" }));
  };
  screen.addEventListener("resize", fit);
};

/** Call once when the app starts: the browser offers the installation before any page has loaded. */
export const setupInstalledApp = () => {
  fitKeyboard();
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    setInstallPrompt(event as InstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => setInstallPrompt(null));
  if (import.meta.env.PROD && "serviceWorker" in navigator)
    // The app works without it, only without its offline page and notifications
    navigator.serviceWorker.register("/sw.js").catch(() => {});
};

export const isAppleTouch = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** How this device can install the app: by a question from the browser, by hand on an iPhone, or not (any more). */
export const useInstallApp = () => {
  const prompt = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => installPrompt,
    () => null
  );
  const way = isInstalledApp() ? null : prompt ? "prompt" : isAppleTouch() ? "by-hand" : null;
  const install = async () => {
    await prompt?.prompt();
    // An event can ask only once
    setInstallPrompt(null);
  };
  return { way, install } as const;
};
