/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** The Android app (apps/android) shows this web app, and adds its version to the first address: ?android_app=3 */
const PARAMETER = "android_app";
const PACKAGE = "tech.plivix.tasks";
/** Version 1.1 and older did not tell. They can't update themselves, so their people install the new one by hand. */
const SILENT_VERSION = 2;
export const FIRST_WITH_UPDATES = 3;

/**
 * Of this tab only: the Android app and Chrome share everything else, and a tab in Chrome is not the app.
 */
const KEY = "plivix_android_app";

/** Call once, before anything goes to another address */
export const rememberAndroidApp = () => {
  const url = new URL(window.location.href);
  const told = Number(url.searchParams.get(PARAMETER));
  const isApp = document.referrer.startsWith(`android-app://${PACKAGE}`);
  try {
    if (told) sessionStorage.setItem(KEY, String(told));
    else if (isApp && !sessionStorage.getItem(KEY)) sessionStorage.setItem(KEY, String(SILENT_VERSION));
  } catch {
    // Without storage, the app works and does not tell about updates
  }
  if (!url.searchParams.has(PARAMETER)) return;
  url.searchParams.delete(PARAMETER);
  window.history.replaceState(window.history.state, "", url);
};

/** The version of the Android app around this page, or null in a browser */
export const androidAppVersion = () => {
  try {
    return Number(sessionStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};

/** On an Android phone, outside of the Android app */
export const canGetAndroidApp = () =>
  typeof navigator !== "undefined" && /Android/.test(navigator.userAgent) && !androidAppVersion();

/** Where a person with this version gets the new one. UpdateActivity in apps/android answers to the first. */
export const updateLink = (version: number) =>
  version >= FIRST_WITH_UPDATES
    ? `intent://update#Intent;scheme=plivix-tasks;package=${PACKAGE};S.browser_fallback_url=${encodeURIComponent(
        `${window.location.origin}/app/`
      )};end`
    : "/app/";
