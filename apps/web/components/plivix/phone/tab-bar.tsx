/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { AddOutline, ChevronUpOutline, InboxOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { cn } from "@plane/utils";
import { AnimatedCheckmark, AnimatedHome, AnimatedIcon } from "@plivix/icons/animated";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useUserPermissions } from "@/hooks/store/user";
import useLocalStorage from "@/hooks/use-local-storage";
import { useChatCount } from "../chat/use-chat";
import { EXIT } from "../motion/motion-provider";
import { useAppBadge } from "../use-app-badge";
import { AppTile } from "./app-tile";
import { CreateSheet } from "./create-sheet";
import { useIsInConversation, usePhoneMainPage, usePhoneSheet } from "./phone-state";
import { ProfileSheet } from "./profile-sheet";
import { usePhoneApps } from "./use-phone-apps";
import type { TPhoneApp } from "./use-phone-apps";

const GLASS = "border border-subtle bg-layer-1/85 shadow-raised-300 backdrop-blur-xl";
const TAB =
  "relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent-strong focus-visible:ring-inset";

type TabContentProps = { icon: ReactNode; isActive: boolean; count?: number; children?: ReactNode };

function TabContent({ icon, isActive, count = 0, children }: TabContentProps) {
  return (
    <>
      {isActive && (
        <m.span
          layoutId="phone-tab"
          aria-hidden="true"
          className="absolute inset-0 bg-layer-3"
          style={{ borderRadius: 24 }}
        />
      )}
      <span className={cn("relative flex items-center gap-0.5", isActive && "plivix-filled-icon")}>
        {icon}
        {children}
        {count > 0 && (
          <span className="absolute -top-2 left-3.5 min-w-4 rounded-full bg-danger-primary px-1 text-center text-[10px] leading-4 font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
    </>
  );
}

function Tab({ href, label, ...content }: TabContentProps & { href: string; label: string }) {
  const { isActive, count } = content;
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={count ? `${label}, ${count} unread` : label}
      className={cn(TAB, isActive ? "text-accent-primary" : "text-secondary")}
    >
      <TabContent {...content} />
    </Link>
  );
}

const APP = "flex flex-col items-center gap-1.5 min-w-0 rounded-xl outline-none";

function App({ app, isChosen, onOpen }: { app: TPhoneApp; isChosen: boolean; onOpen: () => void }) {
  const className = cn(APP, isChosen ? "text-primary" : "text-tertiary");
  const content = (
    <>
      <span
        className={cn(
          "relative grid aspect-square w-full max-w-17 place-items-center rounded-2xl border-2 border-transparent bg-layer-2",
          isChosen && "border-accent-strong"
        )}
      >
        <AppTile color={app.color}>{app.icon}</AppTile>
        {!!app.badge && (
          <span className="absolute -top-1 -right-1 min-w-4.5 rounded-full bg-danger-primary px-1 text-center text-[11px] leading-4.5 font-semibold text-white">
            {app.badge > 99 ? "99+" : app.badge}
          </span>
        )}
      </span>
      <span className="text-[11px] leading-4 font-medium whitespace-nowrap">{app.label}</span>
    </>
  );
  return app.isExternal ? (
    <a href={app.href} target="_blank" rel="noopener noreferrer" className={className} onClick={onOpen}>
      {content}
    </a>
  ) : (
    <Link href={app.href} replace className={className} aria-current={isChosen ? "page" : undefined}>
      {content}
    </Link>
  );
}

/** The bar at the bottom of the app on a phone. It opens upwards to show all apps. */
export const PhoneTabBar = observer(function PhoneTabBar() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const pathname = usePathname();
  const mainPage = usePhoneMainPage();
  const isInConversation = useIsInConversation();
  const { sheet, openSheet, closeSheet } = usePhoneSheet();
  const { unreadNotificationsCount } = useWorkspaceNotifications();
  const { peekIssue } = useIssueDetail();
  const { allowPermissions } = useUserPermissions();
  const chatCount = useChatCount(workspaceSlug);
  const apps = usePhoneApps();
  const { storedValue: lastApp, setValue: setLastApp } = useLocalStorage<string>("plivix_phone_app", "Spaces");

  const base = `/${workspaceSlug}`;
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const unreadCount =
    unreadNotificationsCount.total_unread_notifications_count +
    unreadNotificationsCount.mention_unread_notifications_count;
  useAppBadge(unreadCount + chatCount);

  const isAppsOpen = sheet === "apps";
  const openApp = apps.find(({ isOpen }) => isOpen);
  // The last place in the bar belongs to the app that was used last
  const shownApp = openApp ?? apps.find(({ label }) => label === lastApp) ?? apps[0];
  const openLabel = openApp?.label;
  useEffect(() => {
    if (openLabel && openLabel !== lastApp) setLastApp(openLabel);
  }, [openLabel, lastApp, setLastApp]);

  useEffect(() => {
    if (!isAppsOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && closeSheet();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  });

  // An open task takes the whole screen
  if (peekIssue || isInConversation) return null;
  const isOn = (page: typeof mainPage) => mainPage === page && !isAppsOpen;
  const isAppTab = isAppsOpen || !!openApp;

  return (
    <>
      <CreateSheet isOpen={sheet === "create"} onClose={closeSheet} />
      <ProfileSheet isOpen={sheet === "profile"} onClose={closeSheet} />
      {isAppsOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close the apps"
          onClick={closeSheet}
          className="absolute inset-0 z-[23] bg-backdrop/40"
        />
      )}
      <div className={cn("phone-tab-bar relative z-[24] shrink-0", !mainPage && "plivix-tab-bar-room bg-surface-1")}>
        <nav
          aria-label="Main"
          className="pointer-events-none absolute inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom)-10px,0px)+10px)] mx-auto flex max-w-md items-end gap-2.5 px-5"
        >
          <div className={cn("pointer-events-auto min-w-0 flex-1 overflow-hidden rounded-[30px]", GLASS)}>
            <AnimatePresence initial={false}>
              {isAppsOpen && (
                <m.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0, transition: EXIT }}
                >
                  <div className="grid max-h-[65dvh] grid-cols-4 gap-x-3 gap-y-3.5 overflow-x-hidden overflow-y-auto px-4 pt-5 pb-3">
                    {apps.map((app) => (
                      <App key={app.label} app={app} isChosen={!!app.isOpen} onOpen={closeSheet} />
                    ))}
                  </div>
                </m.div>
              )}
            </AnimatePresence>
            <div className="flex p-1.5">
              <Tab
                href={`${base}/`}
                label="Home"
                icon={<AnimatedIcon icon={AnimatedHome} size={24} isActive={isOn("home")} />}
                isActive={isOn("home")}
                count={chatCount}
              />
              <Tab
                href={`${base}/notifications`}
                label="Inbox"
                icon={<InboxOutline className="size-6" />}
                isActive={isOn("inbox")}
                count={unreadCount}
              />
              {isMember && (
                <Tab
                  href={`${base}/my-work`}
                  label="My Tasks"
                  icon={<AnimatedIcon icon={AnimatedCheckmark} size={24} isActive={isOn("my-work")} />}
                  isActive={isOn("my-work") || (pathname.startsWith(`${base}/my-work`) && !isAppsOpen)}
                />
              )}
              <button
                type="button"
                aria-label={`${shownApp?.label ?? "Apps"}. Show all apps`}
                aria-expanded={isAppsOpen}
                onClick={() => (isAppsOpen ? closeSheet() : openSheet("apps"))}
                className={cn(TAB, isAppTab ? "text-accent-primary" : "text-secondary")}
              >
                <TabContent icon={shownApp?.icon} isActive={isAppTab}>
                  <ChevronUpOutline className={cn("size-3.5 transition-transform", !isAppsOpen && "rotate-180")} />
                </TabContent>
              </button>
            </div>
          </div>
          {isMember && (
            <button
              type="button"
              aria-label="Create"
              aria-haspopup="dialog"
              onClick={() => openSheet("create")}
              className={cn(
                "pointer-events-auto grid size-15.5 shrink-0 place-items-center rounded-full text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:scale-95",
                GLASS
              )}
            >
              <AddOutline className="size-6" />
            </button>
          )}
        </nav>
      </div>
    </>
  );
});
