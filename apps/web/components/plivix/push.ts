/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useContext, useEffect } from "react";
import useSWR from "swr";
import { getValueFromLocalStorage, setValueIntoLocalStorage } from "@/hooks/use-local-storage";
import { StoreContext } from "@/lib/store-context";
import { plivixService } from "@/services/plivix.service";
import { isInstalledApp } from "./live/refresh";

export type TPushState =
  /** This browser can't show notifications. On an iPhone, only the installed app can. */
  | "unsupported"
  /** The person said no, and only the settings of the browser can change that. */
  | "blocked"
  | "off"
  | "on";

const isSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const isPushAllowed = () => isSupported() && Notification.permission === "granted";

const getSubscription = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();

const readState = async (): Promise<TPushState> => {
  if (!isSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await getSubscription()) ? "on" : "off";
};

/** Brave asks for the push service of Google to be turned on first, and says so nowhere */
export const isBrave = () => "brave" in navigator;
export const BRAVE_HELP =
  "Open brave://settings/privacy, turn on “Use Google services for push messaging”, restart Brave, then try again.";

export const pushFailure = () => ({
  type: "error" as const,
  title: "Notifications are still off",
  message: isBrave() ? BRAVE_HELP : "Please try again in a moment.",
});

/** Who turned notifications on here. It outlasts signing out, so that they are back when this person signs in again. */
const WANTED_BY = "plivix_push_wanted_by";

/** Tells the server about this browser. Also for one that it knows already: that changes nothing. */
const register = async () => {
  const known = await getSubscription();
  const registration = await navigator.serviceWorker.ready;
  const { public_key } = await plivixService.pushKey();
  const subscription =
    known ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: public_key,
    }));
  const { endpoint, keys } = subscription.toJSON();
  try {
    await plivixService.addPushDevice({
      endpoint: endpoint ?? "",
      p256dh: keys?.p256dh ?? "",
      auth: keys?.auth ?? "",
    });
  } catch (error) {
    if (!known) await subscription.unsubscribe();
    throw error;
  }
};

const start = async () => {
  // Safari only asks when this is the first thing after the tap
  if ((await Notification.requestPermission()) === "granted") await register();
};

/** Takes away the notifications about something that the person has just seen */
export const clearNotifications = async (tag: string) => {
  if (!("serviceWorker" in navigator)) return;
  const shown = await (await navigator.serviceWorker.getRegistration())?.getNotifications({ tag });
  shown?.forEach((notification) => notification.close());
};

/** Also called when a person signs out, so a shared device never shows their notifications. */
export const stopPush = async () => {
  if (!isSupported()) return;
  const subscription = await getSubscription();
  if (!subscription) return;
  await Promise.allSettled([plivixService.removePushDevice(subscription.endpoint), subscription.unsubscribe()]);
};

/** The notifications of this one device. */
export const usePush = () => {
  const { user } = useContext(StoreContext);
  const { data: state, error, mutate } = useSWR("PLIVIX_PUSH_STATE", readState);
  const setIsOn = async (isOn: boolean) => {
    try {
      await (isOn ? start() : stopPush());
      setValueIntoLocalStorage(WANTED_BY, isOn ? (user.data?.id ?? null) : null);
    } finally {
      await mutate();
    }
  };
  return { state, error: error as unknown, setIsOn } as const;
};

/**
 * Once for each time that the app starts: turns notifications on again for a person who had them here. Browsers and
 * the server forget a device now and then, and signing out ends them too. The installed app always has them on.
 */
export const useKeepPush = (userId: string | undefined) => {
  const { data: state, mutate } = useSWR("PLIVIX_PUSH_STATE", readState);
  useEffect(() => {
    if (!userId || !state || !isPushAllowed()) return;
    const keep = async () => {
      if (await getSubscription()) setValueIntoLocalStorage(WANTED_BY, userId);
      else if (!isInstalledApp() && getValueFromLocalStorage(WANTED_BY, null) !== userId) return;
      await register();
      await mutate();
    };
    // The next start tries again
    keep().catch(() => {});
  }, [userId, state, mutate]);
};
