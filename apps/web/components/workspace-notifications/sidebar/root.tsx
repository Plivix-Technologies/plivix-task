/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// plane imports
import { Icon } from "@makeplane/propel/components/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { ScrollArea } from "@makeplane/propel/components/scroll-area";
import { Tab, Tabs, TabsList, TabsPanel } from "@makeplane/propel/components/tabs";
import { ChevronDownOutline, InboxOutline, TickOutline } from "@makeplane/propel/icons";
import { NOTIFICATION_TABS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { cn, getNumberCount } from "@plane/utils";
// components
import { PhonePage } from "@/components/plivix/phone/phone-page";
import { useIsPhone } from "@/components/plivix/use-is-phone";
// hooks
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useWorkspace } from "@/hooks/store/use-workspace";
import type { TInboxFolder } from "@/store/notifications/workspace-notifications.store";
// local imports
import { NotificationEmptyState } from "./empty-state";
import { AppliedFilters } from "./filters/applied-filter";
import { NotificationSidebarHeader } from "./header";
import { NotificationSidebarHeaderOptions } from "./header/options";
import { NotificationsLoader } from "./loader";
import { NotificationCardListRoot } from "../notification-card/root";

export const NotificationsSidebarRoot = observer(function NotificationsSidebarRoot() {
  const { workspaceSlug } = useParams();
  // hooks
  const { getWorkspaceBySlug } = useWorkspace();
  const {
    currentSelectedNotificationId,
    unreadNotificationsCount,
    loader,
    notificationIdsByWorkspaceId,
    inboxFolder,
    showInbox,
  } = useWorkspaceNotifications();

  const { t } = useTranslation();
  const isPhone = useIsPhone();
  // derived values
  const workspace = workspaceSlug ? getWorkspaceBySlug(workspaceSlug.toString()) : undefined;
  const notificationIds = workspace ? notificationIdsByWorkspaceId(workspace.id) : undefined;

  const folders: { value: TInboxFolder; label: string; count?: number }[] = [
    ...NOTIFICATION_TABS.map((tab) => ({
      value: tab.value,
      label: t(tab.i18n_label),
      count: tab.count(unreadNotificationsCount),
    })),
    { value: "later", label: "Later" },
    { value: "cleared", label: "Cleared" },
  ];

  if (!workspaceSlug || !workspace) return <></>;

  const list =
    loader === "init-loader" ? (
      <div className="relative h-full w-full overflow-hidden">
        <NotificationsLoader />
      </div>
    ) : notificationIds && notificationIds.length > 0 ? (
      <NotificationCardListRoot workspaceSlug={workspaceSlug.toString()} workspaceId={workspace.id} />
    ) : (
      <div className="relative flex h-full w-full items-center justify-center">
        <NotificationEmptyState folder={inboxFolder} />
      </div>
    );

  if (isPhone)
    return (
      <div className={cn("size-full shrink-0", currentSelectedNotificationId && "hidden")}>
        <PhonePage
          title={t("notification.label")}
          bar={
            <>
              <div className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-subtle px-4">
                <Menu>
                  <MenuTrigger
                    render={
                      <button
                        type="button"
                        className="flex h-10 items-center gap-2 rounded-md text-body-md-medium text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong"
                      >
                        <InboxOutline className="size-4.5 text-secondary" />
                        {folders.find(({ value }) => value === inboxFolder)?.label}
                        <ChevronDownOutline className="size-4 text-tertiary" />
                      </button>
                    }
                  />
                  <MenuContent side="bottom" align="start">
                    {folders.map(({ value, label, count = 0 }) => (
                      <MenuItem
                        key={value}
                        icon={value === inboxFolder ? <Icon icon={TickOutline} /> : <span className="size-4" />}
                        label={count > 0 ? `${label} (${getNumberCount(count)})` : label}
                        onClick={() => showInbox(value)}
                      />
                    ))}
                  </MenuContent>
                </Menu>
                <div className="flex items-center gap-2">
                  <NotificationSidebarHeaderOptions />
                  <NotificationSidebarHeader
                    workspaceSlug={workspaceSlug.toString()}
                    hasItems={!!notificationIds?.length}
                  />
                </div>
              </div>
              <AppliedFilters workspaceSlug={workspaceSlug.toString()} />
            </>
          }
        >
          {list}
        </PhonePage>
      </div>
    );

  return (
    <div
      className={cn(
        "relative h-full shrink-0 bg-surface-1",
        // An open task takes the place of the list
        currentSelectedNotificationId ? "hidden" : "w-full"
      )}
    >
      <div className="flex h-full flex-col overflow-hidden">
        <NotificationSidebarHeader workspaceSlug={workspaceSlug.toString()} hasItems={!!notificationIds?.length} />

        <Tabs variant="contained" layout="fill" value={inboxFolder} onValueChange={showInbox}>
          <div className="flex items-center justify-between gap-2 self-stretch border-b border-subtle px-3 pt-2 pb-2 md:px-5">
            <div className="no-scrollbar min-w-0 overflow-x-auto">
              <TabsList aria-label={t("notification.label")}>
                {folders.map(({ value, label, count = 0 }) => {
                  const formattedCount = getNumberCount(count);
                  return (
                    <Tab
                      key={value}
                      value={value}
                      label=""
                      aria-label={count > 0 ? `${label} ${formattedCount}` : label}
                      icon={
                        <span className="flex items-center gap-2">
                          <span>{label}</span>
                          {count > 0 && <span>{formattedCount}</span>}
                        </span>
                      }
                    />
                  );
                })}
              </TabsList>
            </div>

            <NotificationSidebarHeaderOptions />
          </div>

          {/* applied filters */}
          <AppliedFilters workspaceSlug={workspaceSlug.toString()} />

          <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden">
            <TabsPanel value={inboxFolder}>
              {notificationIds?.length && loader !== "init-loader" ? (
                <div className="flex h-full min-h-0 flex-col">
                  <ScrollArea orientation="vertical" size="sm">
                    <div className="flex flex-col gap-px">{list}</div>
                  </ScrollArea>
                </div>
              ) : (
                list
              )}
            </TabsPanel>
          </div>
        </Tabs>
      </div>
    </div>
  );
});
