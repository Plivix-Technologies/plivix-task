/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { Avatar } from "@makeplane/propel/components/avatar";
import { SearchOutline, UserPlusOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { getFileURL } from "@plane/utils";
import { PageHead } from "@/components/core/page-title";
import { usePowerK } from "@/hooks/store/use-power-k";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { RefreshButton } from "../live/refresh-button";
import { usePhoneSheet } from "./phone-state";

const ROUND =
  "grid size-9 place-items-center rounded-full text-icon-primary outline-none active:bg-layer-transparent-active focus-visible:ring-2 focus-visible:ring-accent-strong";

type Props = {
  title: string;
  /** In the place of the title, such as the menu of workspaces */
  heading?: ReactNode;
  /** A button next to the search field */
  tool?: ReactNode;
  /** Stays at the top of the panel while the rest scrolls */
  bar?: ReactNode;
  children: ReactNode;
};

/** A page of the bar at the bottom of a phone: title, search, and a panel with round corners. */
export const PhonePage = observer(function PhonePage({ title, heading, tool, bar, children }: Props) {
  const { workspaceSlug } = useParams();
  const router = useAppRouter();
  const { togglePowerKModal } = usePowerK();
  const { data: me } = useUser();
  const { allowPermissions } = useUserPermissions();
  const { openSheet } = usePhoneSheet();
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);

  return (
    <div className="flex size-full flex-col bg-[var(--plivix-frame)]">
      {!heading && <PageHead title={title} />}
      <header className="plivix-chrome flex shrink-0 flex-col gap-2 bg-canvas px-4 pt-1 pb-3">
        <div className="flex h-9 items-center justify-between gap-2">
          {heading ?? <h1 className="truncate text-[20px] leading-7 font-medium text-primary">{title}</h1>}
          <div className="flex shrink-0 items-center gap-1">
            <RefreshButton />
            {isAdmin && (
              <button
                type="button"
                aria-label="Invite people"
                className={ROUND}
                onClick={() => router.push(`/${workspaceSlug}/settings/members`)}
              >
                <span className="plivix-filled-icon">
                  <UserPlusOutline className="size-5" />
                </span>
              </button>
            )}
            <button
              type="button"
              aria-label="Your profile"
              aria-haspopup="dialog"
              onClick={() => openSheet("profile")}
              className="relative rounded-full bg-layer-1 p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong"
            >
              <Avatar
                alt=""
                fallback={me?.display_name?.[0]?.toUpperCase()}
                src={getFileURL(me?.avatar_url ?? "")}
                size="lg"
              />
              <span
                aria-hidden="true"
                className="absolute right-0.5 bottom-0.5 size-3 rounded-full border-2 border-[var(--bg-canvas)] bg-[#2f9e44]"
              />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => togglePowerKModal(true)}
            className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-layer-1 px-3.5 text-left text-body-md-regular text-tertiary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:bg-layer-1-active"
          >
            <SearchOutline className="size-4.5" />
            Search
          </button>
          {tool}
        </div>
      </header>
      <div className="plivix-phone-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[20px] bg-surface-1">
        {bar}
        <div className="plivix-under-tab-bar min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>
  );
});
