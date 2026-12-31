/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { useParams } from "next/navigation";
// plane imports
import { PROFILE_SETTINGS, PROFILE_SETTINGS_TABS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import type { TProfileSettingsTabs } from "@plane/types";
import { cn } from "@plane/utils";
// components
import { LogoSpinner } from "@/components/common/logo-spinner";
import { PageHead } from "@/components/core/page-title";
import { SettingsMobileNav } from "@/components/settings/mobile/nav";
import { ProfileSettingsContent } from "@/components/settings/profile/content";
import { ProfileSettingsSidebarRoot } from "@/components/settings/profile/sidebar";
// hooks
import { useUser } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
// local imports
import type { Route } from "../+types/layout";

/** The menu behind the button on a phone */
function PhoneMenu({ className }: { className?: string }) {
  const router = useAppRouter();
  const { profileTabId } = useParams();
  return (
    <ProfileSettingsSidebarRoot
      activeTab={profileTabId as TProfileSettingsTabs}
      className={cn("w-[250px]", className)}
      updateActiveTab={(tab) => router.push(`/settings/profile/${tab}`)}
    />
  );
}

function ProfileSettingsPage(props: Route.ComponentProps) {
  const { profileTabId } = props.params;
  // router
  const router = useAppRouter();
  // store hooks
  const { data: currentUser } = useUser();
  // translation
  const { t } = useTranslation();
  // derived values
  const isAValidTab = PROFILE_SETTINGS_TABS.includes(profileTabId as TProfileSettingsTabs);

  if (!currentUser || !isAValidTab)
    return (
      <div className="grid size-full place-items-center px-4">
        <LogoSpinner />
      </div>
    );

  return (
    <>
      <PageHead title={`${t("profile.label")} - ${t("general_settings")}`} />
      <div className="relative flex size-full flex-col">
        <SettingsMobileNav
          hamburgerContent={PhoneMenu}
          activePath={PROFILE_SETTINGS[profileTabId as TProfileSettingsTabs].i18n_label}
        />
        <div className="flex min-h-0 w-full flex-1">
          <ProfileSettingsSidebarRoot
            activeTab={profileTabId as TProfileSettingsTabs}
            className="w-[250px] max-md:hidden"
            updateActiveTab={(tab) => router.push(`/settings/profile/${tab}`)}
          />
          <ProfileSettingsContent
            activeTab={profileTabId as TProfileSettingsTabs}
            className="mx-auto w-fit max-w-225 grow md:px-page-x md:py-20"
          />
        </div>
      </div>
    </>
  );
}

export default observer(ProfileSettingsPage);
