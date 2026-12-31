/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { setToast } from "@plane/blocks/toast";
import { call } from "../office/call";
import { refreshOnce } from "./refresh";

export const isTyping = () => !!document.activeElement?.closest('input, textarea, [contenteditable="true"]');

type TManifest = { version?: string };

/** Each release has its own list of files, which the page names. */
const isNewVersion = async () => {
  const { version } = (window as { __reactRouterManifest?: TManifest }).__reactRouterManifest ?? {};
  if (!import.meta.env.PROD || !version) return false;
  const page = await fetch("/", { cache: "no-store", headers: { Accept: "text/html" } });
  return page.ok && !(await page.text()).includes(`manifest-${version}`);
};

let loadPage: (() => Promise<unknown>) | undefined;

/** LiveHost knows what is on the screen, and says here how to load it again. */
export const setPageLoader = (load: () => Promise<unknown>) => {
  loadPage = load;
  return () => {
    if (loadPage === load) loadPage = undefined;
  };
};

/** What the refresh button and pulling the page down do: everything on the screen again, in a new version if there is one. */
export const refreshPage = async () => {
  const isDone = await refreshOnce(async () => {
    // Starting again would end a call, and lose what the person is typing
    if (!call.get().call && !isTyping() && (await isNewVersion())) return window.location.reload();
    await loadPage?.();
  });
  if (!isDone)
    setToast({ type: "error", title: "Couldn't refresh", message: "Check your internet connection and try again." });
};
