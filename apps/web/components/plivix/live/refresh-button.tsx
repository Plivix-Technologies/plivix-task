/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useSyncExternalStore } from "react";
import { cn } from "@plane/utils";
import { IconButton } from "@makeplane/propel/elements/icon-button";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import { RefreshOutline } from "@makeplane/propel/icons";
import { isRefreshing, onRefreshing } from "./refresh";
import { refreshPage } from "./refresh-page";

/** The refresh button of the installed app, which has no browser bar. In a browser it does not show. */
export function RefreshButton({ className }: { className?: string }) {
  const isBusy = useSyncExternalStore(onRefreshing, isRefreshing, () => false);
  return (
    <span data-prevent-outside-click className={cn("plivix-only-installed shrink-0", className)}>
      <Tooltip label="Refresh" side="bottom">
        <IconButton
          variant="ghost"
          size="md"
          aria-label="Refresh"
          aria-busy={isBusy}
          onClick={() => void refreshPage()}
        >
          <RefreshOutline className={cn("size-[18px]", isBusy && "animate-[spin_700ms_linear_infinite]")} />
        </IconButton>
      </Tooltip>
    </span>
  );
}
