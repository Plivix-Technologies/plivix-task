/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  CalendarOutline,
  ChevronRightOutline,
  DownloadOutline,
  EditOutline,
  InfoOutline,
  LogOutOutline,
  MailOutline,
  PreferencesOutline,
  SettingsOutline,
  UserOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { cn, getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { canGetAndroidApp } from "../app-update/android-app";
import { PushSettingsDialog } from "../push-settings";
import { PushSwitch } from "../push-switch";
import { useOrgChart } from "../teams/use-org-chart";
import { useTeams } from "../teams/use-teams";
import { TaskRow } from "../home/my-work-card";
import { groupTasks } from "../home/task-groups";
import { useMyTasks } from "../use-my-tasks";
import { AppTile } from "./app-tile";
import { BottomSheet } from "./bottom-sheet";
import { useInstallApp } from "./install-app";
import { usePhoneSheet } from "./phone-state";
import { SoundSwitch } from "../motion/sound-switch";

const ROW =
  "flex min-h-11 w-full items-center gap-2.5 px-1 text-left text-[16px] text-primary outline-none active:bg-layer-transparent-active";

type RowProps = {
  icon: ReactNode;
  label: string;
  /** What stands at the right, such as the name of the manager */
  value?: string;
  href?: string;
  isExternal?: boolean;
  isOpen?: boolean;
  onClick?: () => void;
  isDanger?: boolean;
};

function Row({ icon, label, value, href, isExternal, isOpen, onClick, isDanger }: RowProps) {
  const content = (
    <>
      <span className={cn("grid size-7 shrink-0 place-items-center text-secondary", isDanger && "text-danger-primary")}>
        {icon}
      </span>
      <span className={cn("shrink-0", isDanger && "text-danger-primary")}>{label}</span>
      <span className="min-w-0 flex-1 truncate text-right text-[16px] text-tertiary">{value}</span>
      {(href || onClick) && !isDanger && (
        <ChevronRightOutline
          className={cn("size-4.5 shrink-0 text-placeholder transition-transform", isOpen && "rotate-90")}
        />
      )}
    </>
  );
  if (href && isExternal)
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={ROW}>
        {content}
      </a>
    );
  if (href)
    return (
      <Link href={href} replace className={ROW}>
        {content}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} aria-expanded={isOpen} className={ROW}>
        {content}
      </button>
    );
  return <div className={ROW}>{content}</div>;
}

const Group = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section aria-label={title} className="flex flex-col">
    {title && <h3 className="px-1 pt-1 pb-1 text-[15px] text-tertiary">{title}</h3>}
    {children}
  </section>
);

const Profile = observer(function Profile() {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { t } = useTranslation();
  const { data: me, signOut } = useUser();
  const { workspace } = useMember();
  const { allowPermissions } = useUserPermissions();
  const { chart, nameOf } = useOrgChart(workspaceSlug);
  const { teams } = useTeams(workspaceSlug);
  const { way, install } = useInstallApp();
  const { tasks, isDone } = useMyTasks(workspaceSlug);
  const { goTo } = usePhoneSheet();
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isPushOpen, setIsPushOpen] = useState(false);

  const base = `/${workspaceSlug}`;
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const card = chart?.people.find(({ user_id }) => user_id === me?.id);
  const manager = chart?.people.find(({ id }) => id === card?.manager_id);
  const myTeams = (teams ?? []).filter(({ member_ids }) => me && member_ids.includes(me.id));
  const { priorities } = groupTasks(tasks, isDone);
  const name = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim() || me?.display_name;
  const picture = getFileURL(me?.avatar_url ?? "");

  const handleSignOut = () =>
    signOut().catch(() =>
      setToast({
        type: "error",
        title: t("auth.sign_out.toast.error.title"),
        message: t("auth.sign_out.toast.error.message"),
      })
    );

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-5 px-1 pb-4">
      <PushSettingsDialog isOpen={isPushOpen} onClose={() => setIsPushOpen(false)} />
      <div className="flex gap-4">
        <span className="grid size-30 shrink-0 place-items-center overflow-hidden rounded-2xl bg-accent-subtle text-h1-semibold text-accent-primary">
          {picture ? (
            <img src={picture} alt="" className="size-full object-cover" />
          ) : (
            me?.display_name?.[0]?.toUpperCase()
          )}
        </span>
        <div className="flex min-w-0 flex-col gap-1 pt-1">
          <p className="text-[20px] leading-7 font-medium break-words text-primary">{name}</p>
          <p className="text-body-sm-regular text-tertiary">{workspace.memberMap?.[me?.id ?? ""]?.company_role}</p>
        </div>
      </div>
      <p className="-mt-2 flex h-11 items-center gap-3 rounded-xl bg-layer-1 px-4 text-[16px] text-secondary">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#2f9e44]" />
        Online
      </p>
      <Group>
        {isMember && <Row label="Planner" icon={<CalendarOutline className="size-5" />} href={`${base}/planner/`} />}
        <Row label="Edit profile" icon={<EditOutline className="size-5" />} href={`${base}/settings/my/general/`} />
        <Row label="Settings" icon={<SettingsOutline className="size-5" />} href={`${base}/settings/`} />
      </Group>
      <Group title="Details">
        {manager && (
          <Row
            label="Manager"
            value={nameOf(manager)}
            icon={<UserOutline className="size-5" />}
            href={`${base}/teams/org-chart/`}
          />
        )}
        <Row label="Email" value={me?.email} icon={<MailOutline className="size-5" />} />
      </Group>
      {isMember && tasks && (
        <section aria-label="Priorities" className="flex flex-col">
          <div className="flex items-center justify-between px-1 pb-1">
            <h3 className="text-[15px] text-tertiary">Priorities</h3>
            {priorities.length > 0 && (
              <Link href={`${base}/my-work?show=priorities`} replace className="text-[15px] text-accent-primary">
                Show all
              </Link>
            )}
          </div>
          {priorities.slice(0, 3).map((task) => (
            <TaskRow key={task.id} task={task} openTask={() => goTo(`${base}/my-work?show=priorities`)} />
          ))}
          {!priorities.length && <p className="px-1 py-2 text-[16px] text-tertiary">You have no priorities</p>}
        </section>
      )}
      {myTeams.length > 0 && (
        <Group title="Teams">
          {myTeams.map((team) => (
            <Row
              key={team.id}
              label={team.name}
              icon={
                <AppTile color={team.color} size={24}>
                  <span className="text-caption-md-semibold">{team.name[0]?.toUpperCase()}</span>
                </AppTile>
              }
              href={`${base}/teams/`}
            />
          ))}
        </Group>
      )}
      <Group title="Notifications">
        <PushSwitch className="flex items-center gap-3 px-1 py-2" />
        <Row label="Customize" icon={<PreferencesOutline className="size-5" />} onClick={() => setIsPushOpen(true)} />
      </Group>
      <Group title="App">
        <SoundSwitch className="px-1 py-3 text-[16px] text-primary" />
        {way && (
          <Row
            label="Install the app"
            icon={<DownloadOutline className="size-5" />}
            isOpen={way === "by-hand" ? isHelpOpen : undefined}
            onClick={() => (way === "prompt" ? void install() : setIsHelpOpen(!isHelpOpen))}
          />
        )}
        {isHelpOpen && (
          <ol className="list-decimal py-2 pl-11 text-body-sm-regular text-secondary">
            <li>Open this page in Safari.</li>
            <li>Tap Share, the square with an arrow.</li>
            <li>Tap “Add to Home Screen”, then “Add”.</li>
          </ol>
        )}
        {canGetAndroidApp() && (
          <Row label="Get the Android app" icon={<DownloadOutline className="size-5" />} href="/app/" isExternal />
        )}
        {isAdmin && (
          <Row label="Invite people" icon={<UserPlusOutline className="size-5" />} href={`${base}/settings/members/`} />
        )}
        <Row label="About" icon={<InfoOutline className="size-5" />} href="/about" />
        <Row
          label={t("sign_out")}
          icon={<LogOutOutline className="size-5" />}
          onClick={() => void handleSignOut()}
          isDanger
        />
      </Group>
    </div>
  );
});

/** Who is signed in, and everything about their account */
export const ProfileSheet = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
  <BottomSheet isOpen={isOpen} onClose={onClose} title="Your profile" isTall isTitleHidden>
    <Profile />
  </BottomSheet>
);
