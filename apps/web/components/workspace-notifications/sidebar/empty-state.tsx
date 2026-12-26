/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// plane imports
import { ENotificationTab } from "@plane/constants";
import { EmptyStateCompact } from "@plane/blocks/empty-state";
import type { TInboxFolder } from "@/store/notifications/workspace-notifications.store";

const TITLES: Record<TInboxFolder, string> = {
  [ENotificationTab.ALL]: "You're all caught up. News about your tasks shows here.",
  [ENotificationTab.MENTIONS]: "Nobody mentioned you yet.",
  later: "Choose the clock on a line of the inbox, and it comes back when you want.",
  cleared: "What you clear from the inbox stays here.",
};

export const NotificationEmptyState = ({ folder }: { folder: TInboxFolder }) => (
  <EmptyStateCompact
    assetKey="inbox"
    assetClassName="size-24"
    title={TITLES[folder]}
    className="max-w-none px-5 text-center"
  />
);
