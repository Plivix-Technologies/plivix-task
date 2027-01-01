/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect } from "react";
import { useSWRConfig } from "swr";
import { API_TOKENS_LIST } from "@plane/constants";
import { isInstalledApp, watchPull } from "./refresh";
import { refreshPage, setPageLoader } from "./refresh-page";

const isTouchScreen = () => window.matchMedia("(pointer: coarse)").matches;

/** On a phone each page has its own top bar, and a page that is kept behind it has one too */
const bottomOfTopBar = () =>
  Math.max(
    0,
    ...[...document.querySelectorAll(".plivix-chrome")]
      .map((bar) => bar.getBoundingClientRect())
      .filter(({ top, width, height }) => width > window.innerWidth / 2 && height < 150 && top < 100)
      .map(({ bottom }) => bottom)
  );

/** Pulling the page down refreshes it: in the installed app, and in the browser of a phone or a tablet. */
export const usePullToRefresh = () =>
  useEffect(() => {
    if (!isInstalledApp() && !isTouchScreen()) return;
    // The browser's own pull would load the whole app again on top of ours, and lose what the person typed
    const roots = [document.documentElement, document.body];
    roots.forEach((root) => root.style.setProperty("overscroll-behavior-y", "none"));
    const stop = watchPull({
      refresh: refreshPage,
      className: "border border-subtle-1 bg-layer-2 text-accent-primary",
      top: bottomOfTopBar,
    });
    return () => {
      stop();
      roots.forEach((root) => root.style.removeProperty("overscroll-behavior-y"));
    };
  }, []);

const ACCOUNT_DATA = [API_TOKENS_LIST, "CURRENT_USER_EMAIL_NOTIFICATION_SETTINGS"];

/** The account settings are outside a workspace, where LiveHost does not look after refreshing. */
export const useAccountRefresh = () => {
  const { mutate } = useSWRConfig();
  useEffect(() => setPageLoader(() => Promise.all(ACCOUNT_DATA.map((key) => mutate(key)))), [mutate]);
  usePullToRefresh();
};
