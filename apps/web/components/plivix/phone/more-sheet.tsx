/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ChevronRightOutline,
  DownloadOutline,
  DraftsOutline,
  InfoOutline,
  LogOutOutline,
  SettingsOutline,
  StickyNoteOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { androidAppVersion } from "../app-update/android-app";
import { PushSwitch } from "../push-switch";
import { useRailItems } from "../rail-items";
import { BottomSheet } from "./bottom-sheet";
import { useInstallApp } from "./install-app";

const ROW =
  "flex h-13 w-full items-center gap-3 px-4 text-left text-body-sm-medium text-primary outline-none active:bg-layer-transparent-active";

function Row({
  icon,
  label,
  href,
  isExternal,
}: {
  icon: ReactNode;
  label: string;
  href: string;
  isExternal?: boolean;
}) {
  const content = (
    <>
      <span className="grid size-6 place-items-center text-secondary">{icon}</span>
      <span className="flex-1">{label}</span>
      <ChevronRightOutline className="size-4 text-placeholder" />
    </>
  );
  return isExternal ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={ROW}>
      {content}
    </a>
  ) : (
    <Link href={href} replace className={ROW}>
      {content}
    </Link>
  );
}

const Group = ({ children }: { children: ReactNode }) => (
  <div className="divide-y divide-subtle overflow-hidden rounded-xl border border-subtle bg-surface-1">{children}</div>
);

/**
 * Everything that has no place of its own in the bar at the bottom of a phone. It is a step in the history of the
 * browser, so Back closes it, and a link in it takes its place.
 */
export const MoreSheet = observer(function MoreSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { workspaceSlug } = useParams();
  const { t } = useTranslation();
  const { signOut } = useUser();
  const { allowPermissions } = useUserPermissions();
  // Home shows the spaces
  const sections = useRailItems().filter(
    ({ label, shouldRender }) => shouldRender && !["Home", "Spaces"].includes(label)
  );
  const { way, install } = useInstallApp();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);

  const handleSignOut = () =>
    signOut().catch(() =>
      setToast({
        type: "error",
        title: t("auth.sign_out.toast.error.title"),
        message: t("auth.sign_out.toast.error.message"),
      })
    );

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="More">
      <div className="mx-auto flex max-w-lg flex-col gap-4">
        {way && (
          <Group>
            <button
              type="button"
              aria-expanded={way === "by-hand" ? isHelpOpen : undefined}
              onClick={() => (way === "prompt" ? void install() : setIsHelpOpen(!isHelpOpen))}
              className={ROW}
            >
              <span className="grid size-6 place-items-center text-accent-primary">
                <DownloadOutline className="size-5" />
              </span>
              <span className="flex-1 text-accent-primary">Install the app</span>
            </button>
            {isHelpOpen && (
              <ol className="list-decimal px-4 py-3 pl-8 text-body-xs-regular text-secondary">
                <li>Open this page in Safari.</li>
                <li>Tap Share, the square with an arrow.</li>
                <li>Tap “Add to Home Screen”, then “Add”.</li>
              </ol>
            )}
          </Group>
        )}
        <Group>
          {sections.map(({ label, icon, href, isExternal }) => (
            <Row key={label} label={label} icon={icon} href={href ?? base} isExternal={isExternal} />
          ))}
        </Group>
        <Group>
          <Row label="Notepad" icon={<StickyNoteOutline className="size-5" />} href={`${base}/stickies`} />
          <Row label="Drafts" icon={<DraftsOutline className="size-5" />} href={`${base}/drafts`} />
        </Group>
        <Group>
          <PushSwitch className="flex items-center gap-3 px-4 py-3" />
          {isAdmin && (
            <Row
              label="Invite people"
              icon={<UserPlusOutline className="size-5" />}
              href={`${base}/settings/members`}
            />
          )}
          <Row label="Settings" icon={<SettingsOutline className="size-5" />} href={`${base}/settings`} />
          {/Android/.test(navigator.userAgent) && !androidAppVersion() && (
            <Row label="Get the Android app" icon={<DownloadOutline className="size-5" />} href="/app/" isExternal />
          )}
          <Row label="About" icon={<InfoOutline className="size-5" />} href="/about" />
        </Group>
        <Group>
          <button type="button" onClick={() => void handleSignOut()} className={ROW}>
            <span className="grid size-6 place-items-center text-danger-primary">
              <LogOutOutline className="size-5" />
            </span>
            <span className="flex-1 text-danger-primary">{t("sign_out")}</span>
          </button>
        </Group>
      </div>
    </BottomSheet>
  );
});
