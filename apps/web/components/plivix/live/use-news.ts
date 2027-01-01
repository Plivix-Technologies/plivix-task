/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useContext, useEffect, useRef } from "react";
import { setToast } from "@plane/blocks/toast";
import { useAppRouter } from "@/hooks/use-app-router";
import { StoreContext } from "@/lib/store-context";
import { plivixService } from "@/services/plivix.service";
import type { TNews } from "@/services/plivix.service";
import notificationService from "@/services/workspace-notification.service";
import { isPushAllowed, usePush } from "../push";

/** More than this at once would cover the page */
const MOST_AT_ONCE = 3;

type TMessage = { id: string; title: string; body: string; url: string; onOpen: () => void };

/** Behind another window nobody sees the corner of the page. Where it may, the app then asks the computer to tell. */
export const canTell = () => !document.hidden || ("serviceWorker" in navigator && isPushAllowed());

export const tellOutside = async ({ id, title, body, url }: Omit<TMessage, "onOpen">) => {
  const registration = await navigator.serviceWorker.getRegistration();
  // The service worker opens the page after a click, as it does for those that the server sends
  // `renotify` is not known to TypeScript yet. Without it, the second one of the same chat comes without a sound.
  const options: NotificationOptions & { renotify: boolean } = {
    renotify: true,
    body,
    tag: id,
    icon: "/icons/app-192.png?v=3",
    badge: "/icons/badge-96x96.png?v=3",
    data: { url },
  };
  await registration?.showNotification(title, options);
};

/** A message in the corner of the page, that opens what it is about. Behind another window, one of the computer. */
export const showMessage = ({ id, title, body, url, onOpen }: TMessage) => {
  if (document.hidden) {
    tellOutside({ id, title, body, url }).catch(() => {});
    return;
  }
  setToast({
    id,
    type: "info",
    title,
    message: body,
    actionItems: [{ label: "Open", onClick: onOpen }],
  });
};

/** Shows what comes into the inbox while the app is open. A device with notifications turned on gets those instead. */
export const useNews = (workspaceSlug: string) => {
  const router = useAppRouter();
  const { workspaceNotification: inbox } = useContext(StoreContext);
  const { state } = usePush();
  /** When the last item came that the person was told about. Undefined before the first look, which is not news. */
  const told = useRef<string | null>(undefined);

  // The service worker asks the open app to show a page, so that it does not have to start again
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const open = ({ data, ports }: MessageEvent<{ open?: string }>) => {
      if (!data?.open) return;
      ports[0]?.postMessage("opened");
      router.push(data.open);
    };
    navigator.serviceWorker.addEventListener("message", open);
    return () => navigator.serviceWorker.removeEventListener("message", open);
  }, [router]);

  const openNews = async ({ url, ids }: TNews) => {
    router.push(url);
    await Promise.allSettled(ids.map((id) => notificationService.markNotificationAsRead(workspaceSlug, id)));
    await inbox.getUnreadNotificationsCount(workspaceSlug).catch(() => {});
  };

  return async (newest: string | null) => {
    if (told.current === undefined) told.current = newest;
    const since = told.current;
    if (!newest || newest === since || !canTell()) return;
    told.current = newest;
    const isInInbox = !document.hidden && window.location.pathname.startsWith(`/${workspaceSlug}/notifications`);
    if (state === "on" || isInInbox) return;
    try {
      const news = await plivixService.news(workspaceSlug, since ?? new Date(0).toISOString());
      if (news.length > MOST_AT_ONCE)
        showMessage({
          id: "news",
          title: `${news.length} new notifications`,
          body: "They are in your inbox.",
          url: `/${workspaceSlug}/notifications/`,
          onOpen: () => router.push(`/${workspaceSlug}/notifications/`),
        });
      else for (const item of news) showMessage({ ...item, id: item.tag, onOpen: () => void openNews(item) });
    } catch {
      told.current = since;
    }
  };
};
