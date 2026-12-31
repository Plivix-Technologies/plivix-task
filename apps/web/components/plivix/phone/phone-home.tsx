/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { UserMenuRoot } from "@/components/workspace/sidebar/user-menu-root";
import { WorkspaceMenuRoot } from "@/components/workspace/sidebar/workspace-menu-root";
import { RefreshButton } from "../live/refresh-button";
import { HomeSidebar } from "../sidebar/home-sidebar";

/** Home on a phone: the inbox, my tasks and the spaces take the whole screen. */
export function PhoneHome() {
  return (
    <div className="flex size-full flex-col bg-surface-1">
      <header className="plivix-chrome flex h-12 shrink-0 items-center justify-between gap-2 bg-canvas px-2">
        <WorkspaceMenuRoot variant="top-navigation" />
        <div className="flex shrink-0 items-center gap-1">
          <RefreshButton />
          <UserMenuRoot />
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <HomeSidebar isPage />
      </div>
    </div>
  );
}
