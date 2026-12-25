/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { observer } from "mobx-react";
import { usePathname } from "next/navigation";
import { useParams } from "react-router";
// plane imports
import { List } from "@makeplane/propel/components/list";
import {
  EUserPermissionsLevel,
  GROUPED_PROFILE_SETTINGS,
  GROUPED_WORKSPACE_SETTINGS,
  PROFILE_SETTINGS_CATEGORIES,
  WORKSPACE_SETTINGS_CATEGORIES,
} from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { joinUrlPath } from "@plane/utils";
// components
import { useIsTimeAccessShown } from "@/components/plivix/time/monitor";
import { PROFILE_SETTINGS_ICONS } from "@/components/settings/profile/sidebar/item-categories";
import { SettingsSidebarItem } from "@/components/settings/sidebar/item";
import { SettingsSidebarSectionHeading } from "@/components/settings/sidebar/section-heading";
// hooks
import { useWorkspace } from "@/hooks/store/use-workspace";
import { useUserPermissions } from "@/hooks/store/user";
// local imports
import { WORKSPACE_SETTINGS_ICONS } from "./item-icon";

export const WorkspaceSettingsSidebarItemCategories = observer(function WorkspaceSettingsSidebarItemCategories() {
  // params
  const { workspaceSlug } = useParams();
  const pathname = usePathname();
  // store hooks
  const { allowPermissions } = useUserPermissions();
  const { currentWorkspace } = useWorkspace();
  const isTimeAccessShown = useIsTimeAccessShown();
  // translation
  const { t } = useTranslation();

  const workspaceItems = WORKSPACE_SETTINGS_CATEGORIES.flatMap((category) =>
    GROUPED_WORKSPACE_SETTINGS[category].filter(
      (item) =>
        allowPermissions(item.access, EUserPermissionsLevel.WORKSPACE, workspaceSlug) &&
        (item.key !== "time-access" || isTimeAccessShown)
    )
  );
  const groups = [
    {
      title: currentWorkspace?.name ?? t("common.workspace"),
      items: workspaceItems.map(({ key, href, i18n_label }) => ({
        href: joinUrlPath(workspaceSlug ?? "", href),
        icon: WORKSPACE_SETTINGS_ICONS[key],
        label: t(i18n_label),
      })),
    },
    {
      title: "My settings",
      items: PROFILE_SETTINGS_CATEGORIES.flatMap((category) => GROUPED_PROFILE_SETTINGS[category]).map(
        ({ key, i18n_label }) => ({
          href: joinUrlPath(workspaceSlug ?? "", "settings/my", key),
          icon: PROFILE_SETTINGS_ICONS[key],
          label: t(i18n_label),
        })
      ),
    },
  ];
  const current = pathname.replace(/\/$/, "");

  return (
    <div className="flex flex-col gap-4 px-3 pb-4">
      {groups.map(
        ({ title, items }) =>
          items.length > 0 && (
            <div key={title} className="shrink-0">
              <SettingsSidebarSectionHeading>
                <span className="block truncate">{title}</span>
              </SettingsSidebarSectionHeading>
              <List gap="px" role="toolbar" aria-label={title}>
                {items.map(({ href, icon, label }) => (
                  <SettingsSidebarItem
                    key={href}
                    as="link"
                    href={href}
                    // The general page is the start of every other address
                    isActive={current === href || (!href.endsWith("/settings") && current.startsWith(`${href}/`))}
                    icon={icon}
                    label={label}
                  />
                ))}
              </List>
            </div>
          )
      )}
    </div>
  );
});
