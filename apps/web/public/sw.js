/**
 * SPDX-License-Identifier: AGPL-3.0-only
 *
 * The service worker of the installed app. It keeps one page for when there is no internet, and shows
 * notifications. It never keeps tasks or other data: everything else goes to the server as always.
 */

const CACHE = "plivix-offline-2";
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(new Request(OFFLINE_PAGE, { cache: "reload" }))));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_PAGE)));
});

/** Safari stops the notifications of an app that keeps one back */
const MUST_SHOW = /AppleWebKit/.test(self.navigator.userAgent) && !/Chrome|Android/.test(self.navigator.userAgent);

const pageOf = (url) => new URL(url, self.location.origin).pathname.replace(/\/$/, "");

/** Whether the person is looking at this very page now, such as the chat that a message came into */
const isOnScreen = async (url) => {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return windows.some((client) => client.focused && pageOf(client.url) === pageOf(url));
};

self.addEventListener("push", (event) => {
  const { title = "Plivix Tasks", body = "", url = "/", tag } = event.data ? event.data.json() : {};
  event.waitUntil(
    isOnScreen(url).then((isSeen) => {
      if (isSeen && !MUST_SHOW) return undefined;
      return self.registration.showNotification(title, {
        body,
        tag,
        // Without this, the second message of the same chat or task takes the place of the first without a sound
        renotify: !!tag,
        timestamp: Date.now(),
        icon: "/icons/app-192.png?v=3",
        badge: "/icons/badge-96x96.png?v=3",
        data: { url },
      });
    })
  );
});

/** The open app goes to the page by itself, which is faster than starting again and keeps a call going */
const showInApp = (client, url) =>
  new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => resolve(true);
    // A page outside of a workspace, such as the sign-in, does not answer
    setTimeout(() => resolve(false), 1000);
    const { pathname, search } = new URL(url);
    client.postMessage({ open: pathname + search }, [port2]);
  });

/** Another app on the same domain, such as monitor.example.com for task.example.com */
const isSisterApp = ({ protocol, origin, hostname }) => {
  const parent = self.location.hostname.split(".").slice(1).join(".");
  return (
    protocol === "https:" &&
    origin !== self.location.origin &&
    parent.includes(".") &&
    hostname.split(".").slice(1).join(".") === parent
  );
};

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url ?? "/", self.location.origin);
  // The Monitor asks for something that is done there, such as to start the timer
  if (isSisterApp(target)) {
    event.waitUntil(self.clients.openWindow(target.href));
    return;
  }
  // Any other notification only ever opens this app
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return (await showInApp(open, url)) || open.navigate(url);
    })
  );
});
