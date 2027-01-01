/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { observer } from "mobx-react";
// plane imports
import {
  FILTER_TYPE_OPTIONS,
  ENotificationLoader,
  ENotificationQueryParamType,
  ENotificationTab,
} from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { setToast } from "@plane/blocks/toast";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@makeplane/propel/components/menu";
import { ArchiveOutline, InboxOutline, MarkAllReadOutline, PreferencesOutline } from "@makeplane/propel/icons";
import { AnimatedBell, AnimatedIcon, AnimatedRefresh } from "@plivix/icons/animated";
import { FilterLinesGlyph } from "@plivix/icons/glyphs";
import { showFailure } from "@/components/plivix/form-dialog";
import { PushSettingsDialog } from "@/components/plivix/push-settings";
import { useIsPhone } from "@/components/plivix/use-is-phone";
// hooks
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { usePlatformOS } from "@/hooks/use-platform-os";

type TNotificationSidebarHeader = {
  workspaceSlug: string;
  /** There is something to clear */
  hasItems: boolean;
};

export const NotificationSidebarHeader = observer(function NotificationSidebarHeader(
  props: TNotificationSidebarHeader
) {
  const { workspaceSlug, hasItems } = props;
  // hooks
  const { t } = useTranslation();
  const { isMobile } = usePlatformOS();
  const isPhone = useIsPhone();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { loader, getNotifications, markAllNotificationsAsRead, inboxFolder, clearInbox, filters, updateFilters } =
    useWorkspaceNotifications();

  const refreshNotifications = async () => {
    if (loader) return;
    try {
      await getNotifications(workspaceSlug, ENotificationLoader.MUTATION_LOADER, ENotificationQueryParamType.CURRENT);
    } catch (error) {
      console.error(error);
    }
  };

  const handleMarkAllNotificationsAsRead = async () => {
    // NOTE: We are using loader to prevent continues request when we are making all the notification to read
    if (loader) return;
    try {
      await markAllNotificationsAsRead(workspaceSlug);
    } catch (error) {
      console.error(error);
    }
  };

  const isInInbox = inboxFolder === ENotificationTab.ALL || inboxFolder === ENotificationTab.MENTIONS;
  const clear = async () => {
    if (loader) return;
    try {
      await clearInbox(workspaceSlug);
      setToast({ type: "success", title: "Your inbox is clear", message: "You find everything in Cleared." });
    } catch (error) {
      showFailure(error);
    }
  };

  if (!workspaceSlug) return <></>;
  // The page on a phone has a title of its own
  if (isPhone)
    return (
      <>
        <Menu>
          <MenuTrigger
            render={
              <IconButton
                size="md"
                variant="ghost"
                icon={<Icon icon={FilterLinesGlyph} />}
                aria-label="Filter and more"
              />
            }
          />
          <MenuContent side="bottom" align="end">
            <MenuCheckboxItem
              label="Only unread"
              checked={!!filters.read}
              onCheckedChange={(isOn) => updateFilters("read", isOn)}
            />
            {FILTER_TYPE_OPTIONS.map(({ value, i18n_label }) => (
              <MenuCheckboxItem
                key={value}
                label={t(i18n_label)}
                checked={!!filters.type?.[value]}
                onCheckedChange={(isOn) => updateFilters("type", { ...filters.type, [value]: isOn })}
              />
            ))}
            <MenuSeparator />
            <MenuItem
              icon={<Icon icon={MarkAllReadOutline} />}
              label={t("notification.options.mark_all_as_read")}
              onClick={() => void handleMarkAllNotificationsAsRead()}
            />
            {isInInbox && hasItems && (
              <MenuItem icon={<Icon icon={ArchiveOutline} />} label="Clear all" onClick={() => void clear()} />
            )}
            <MenuItem
              icon={<Icon icon={PreferencesOutline} />}
              label="Notification settings"
              onClick={() => setIsSettingsOpen(true)}
            />
          </MenuContent>
        </Menu>
        <PushSettingsDialog isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      </>
    );
  return (
    <div className="flex h-12 shrink-0 items-center justify-between border-b border-subtle px-5">
      <h2 className="flex items-center gap-2 text-body-sm-semibold text-primary">
        <InboxOutline className="size-4 text-tertiary" />
        {t("notification.label")}
      </h2>
      <div className="flex items-center gap-1">
        {/* mark all notifications as read*/}
        <IconButton
          size="sm"
          variant="ghost"
          icon={<Icon icon={MarkAllReadOutline} />}
          loading={loader === ENotificationLoader.MARK_ALL_AS_READY}
          aria-label={t("notification.options.mark_all_as_read")}
          showTooltip={!isMobile}
          onClick={() => {
            void handleMarkAllNotificationsAsRead();
          }}
        />

        {/* refetch current notifications: the installed app has a button for the whole page */}
        <span className="plivix-only-browser">
          <IconButton
            size="sm"
            variant="ghost"
            icon={<Icon icon={<AnimatedIcon icon={AnimatedRefresh} size={16} />} />}
            loading={loader === ENotificationLoader.MUTATION_LOADER}
            aria-label={t("notification.options.refresh")}
            showTooltip={!isMobile}
            onClick={() => {
              void refreshNotifications();
            }}
          />
        </span>
        <IconButton
          size="sm"
          variant="ghost"
          icon={<Icon icon={<AnimatedIcon icon={AnimatedBell} size={16} />} />}
          aria-label="Notification settings"
          showTooltip={!isMobile}
          onClick={() => setIsSettingsOpen(true)}
        />
        {isInInbox && hasItems && (
          <Button variant="secondary" size="sm" stretch="auto" label="Clear all" onClick={() => void clear()} />
        )}
        <PushSettingsDialog isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      </div>
    </div>
  );
});
