/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useEffect, useRef } from "react";
import { observer } from "mobx-react";
import { usePathname } from "next/navigation";
import { useOutsideClickDetector } from "@plane/hooks";
import { useTranslation } from "@plane/i18n";
import { ChevronDownOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { RefreshButton } from "@/components/plivix/live/refresh-button";
import { PhoneBackButton } from "@/components/plivix/phone/back-button";
import { useUserSettings } from "@/hooks/store/user";

type Props = {
  hamburgerContent: React.ComponentType<{ className?: string; isMobile?: boolean }>;
  activePath: string;
};

/** The top bar of the settings on a phone: where you are, and on a tap the menu with the other pages */
export const SettingsMobileNav = observer(function SettingsMobileNav(props: Props) {
  const { hamburgerContent: HamburgerContent, activePath } = props;
  // refs
  const sidebarRef = useRef<HTMLDivElement>(null);
  // store hooks
  const { sidebarCollapsed, toggleSidebar } = useUserSettings();
  const { t } = useTranslation();

  const pathname = usePathname();

  useOutsideClickDetector(sidebarRef, () => {
    if (!sidebarCollapsed) toggleSidebar(true);
  });

  // Choosing an item is a click inside the menu, so the outside-click handler never closes it. Close it on navigation.
  useEffect(() => {
    toggleSidebar(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run on route change only
  }, [pathname]);

  const isOpen = !sidebarCollapsed;
  return (
    <div ref={sidebarRef} className="relative z-50 shrink-0 md:hidden">
      <div className="plivix-chrome flex h-12 items-center gap-1 border-b border-subtle bg-surface-1 px-page-x">
        <PhoneBackButton />
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`${t(activePath)}, toggle settings menu`}
          onClick={() => toggleSidebar()}
          className="flex h-11 min-w-0 flex-1 items-center gap-1.5 text-left text-body-sm-semibold text-primary"
        >
          <span className="truncate">{t(activePath)}</span>
          <ChevronDownOutline
            className={cn("size-4 shrink-0 text-tertiary transition-transform", isOpen && "rotate-180")}
          />
        </button>
        <RefreshButton className="-mr-2" />
      </div>
      {isOpen && (
        // Selecting the current page does not change the pathname, so close the menu on any selection too.
        <div role="presentation" className="absolute inset-x-0 top-full" onClick={() => toggleSidebar(true)}>
          <HamburgerContent className="h-auto max-h-[70dvh] w-full border-r-0 border-b border-b-subtle pb-3 shadow-raised-200" />
        </div>
      )}
    </div>
  );
});
