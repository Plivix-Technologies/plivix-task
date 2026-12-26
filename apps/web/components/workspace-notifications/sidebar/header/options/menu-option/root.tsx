/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
// hooks
import { useWorkspaceNotifications } from "@/hooks/store/notifications";

/** Shows only what is not read yet */
export const NotificationHeaderMenuOption = observer(function NotificationHeaderMenuOption() {
  const { filters, updateFilters } = useWorkspaceNotifications();
  return (
    <Button
      variant={filters.read ? "primary" : "secondary"}
      size="sm"
      stretch="auto"
      label="Unread"
      aria-pressed={!!filters.read}
      onClick={() => updateFilters("read", !filters.read)}
    />
  );
});
