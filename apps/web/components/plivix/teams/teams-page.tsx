/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AddOutline,
  DeleteOutline,
  EditOutline,
  MembersOutline,
  MoreHorizontalOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { getFileURL } from "@plane/utils";
import { useAppRouter } from "@/hooks/use-app-router";
import { useMember } from "@/hooks/store/use-member";
import { useUserPermissions } from "@/hooks/store/user";
import { plivixService } from "@/services/plivix.service";
import type { TTeam } from "@/services/plivix.service";
import { PersonDialog } from "../people/person-dialog";
import { useCanEditPerson } from "../people/use-can-edit-person";
import { SectionPage } from "../section-page";
import { TeamDialog } from "./team-dialog";
import { useTeams } from "./use-teams";
import { EmptyArt } from "../motion/empty-art";

type TPersonProps = { id: string; workspaceSlug: string; onEdit?: () => void };

const Person = observer(function Person({ id, workspaceSlug, onEdit }: TPersonProps) {
  const {
    getUserDetails,
    workspace: { memberMap },
  } = useMember();
  const user = getUserDetails(id);
  if (!user) return null;
  const fullName = `${user.first_name} ${user.last_name}`.trim();
  const about = memberMap?.[id]?.company_role || user.email || user.display_name;
  return (
    <div className="relative flex items-center rounded-lg border border-subtle bg-surface-1 hover:border-strong hover:shadow-raised-100">
      <Link
        href={`/${workspaceSlug}/profile/${id}/assigned`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-3 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong"
      >
        <Avatar size="xl" alt="" fallback={user.display_name[0]?.toUpperCase()} src={getFileURL(user.avatar_url)} />
        <span className="min-w-0">
          <span className="block truncate text-body-xs-medium text-primary">{fullName || user.display_name}</span>
          <span className="block truncate text-caption-md-regular text-tertiary">{about}</span>
        </span>
      </Link>
      {onEdit && (
        <span className="pr-2">
          <IconButton
            variant="ghost"
            size="sm"
            icon={<Icon icon={EditOutline} />}
            aria-label={`Edit the details of ${fullName || user.display_name}`}
            onClick={onEdit}
          />
        </span>
      )}
    </div>
  );
});

export const TeamsPage = observer(function TeamsPage({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const {
    getUserDetails,
    workspace: { workspaceMemberIds },
  } = useMember();
  const { allowPermissions } = useUserPermissions();
  const teamId = useSearchParams().get("team");
  const { teams, error, refresh } = useTeams(workspaceSlug);
  const chosen = teams?.find(({ id }) => id === teamId);
  const shownTeams = chosen ? [chosen] : teams;
  const peopleIds = chosen ? chosen.member_ids : workspaceMemberIds;
  const [editing, setEditing] = useState<TTeam | undefined>();
  const [deleting, setDeleting] = useState<TTeam | undefined>();
  const canEditPerson = useCanEditPerson();
  const [editedId, setEditedId] = useState<string | undefined>();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);

  const open = (team?: TTeam) => {
    setEditing(team);
    setIsDialogOpen(true);
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await plivixService.deleteTeam(workspaceSlug, deleting.id);
      setDeleting(undefined);
      void refresh();
    } catch {
      setToast({ type: "error", title: "Team not deleted", message: "Check your connection and try again." });
    }
  };

  return (
    <SectionPage
      icon={<MembersOutline className="size-4 text-tertiary" />}
      title="Teams"
      actions={
        <>
          {isAdmin && (
            <Button
              variant="secondary"
              size="md"
              stretch="auto"
              icon={<Icon icon={UserPlusOutline} />}
              label="Invite people"
              onClick={() => router.push(`/${workspaceSlug}/settings/members`)}
            />
          )}
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            icon={<Icon icon={AddOutline} />}
            label="Team"
            onClick={() => open()}
          />
        </>
      }
    >
      <TeamDialog
        workspaceSlug={workspaceSlug}
        team={editing}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSaved={() => void refresh()}
      />
      {editedId && (
        <PersonDialog workspaceSlug={workspaceSlug} userId={editedId} onClose={() => setEditedId(undefined)} />
      )}
      <ConfirmDialog
        isOpen={!!deleting}
        handleClose={() => setDeleting(undefined)}
        handleSubmit={remove}
        isSubmitting={false}
        title="Delete team"
        content={`"${deleting?.name}" will be deleted. The people and their tasks stay.`}
        primaryButtonText={{ default: "Delete team" }}
      />
      <div className="mx-auto flex max-w-5xl flex-col gap-8 p-5 md:p-8">
        <section className="flex flex-col gap-3">
          <h2 className="text-body-sm-semibold text-primary">{chosen ? "Team" : "Teams"}</h2>
          {!!error && <p className="text-body-xs-regular text-danger-primary">Teams could not be loaded.</p>}
          {teams?.length === 0 && (
            <button
              type="button"
              onClick={() => open()}
              className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-strong px-4 py-8 text-center hover:bg-layer-transparent-hover"
            >
              <EmptyArt art="team" />
              <span className="mt-2 text-body-xs-medium text-primary">Create your first team</span>
              <span className="text-caption-md-regular text-tertiary">
                Group people, such as Design or Development, to see who works together.
              </span>
            </button>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shownTeams?.map((team) => (
              <article key={team.id} className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface-1 p-4">
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-lg font-semibold text-white uppercase"
                    style={{ backgroundColor: team.color }}
                  >
                    {team.name[0]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-body-xs-semibold text-primary">{team.name}</h3>
                    <p className="text-caption-md-regular text-tertiary">
                      {team.member_ids.length} {team.member_ids.length === 1 ? "person" : "people"}
                    </p>
                  </div>
                  <Menu>
                    <MenuTrigger
                      render={
                        <IconButton
                          variant="ghost"
                          size="sm"
                          icon={<Icon icon={MoreHorizontalOutline} />}
                          aria-label={`Options for ${team.name}`}
                        />
                      }
                    />
                    <MenuContent side="bottom" align="end">
                      <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={() => open(team)} />
                      {isAdmin && (
                        <MenuItem
                          icon={<Icon icon={DeleteOutline} />}
                          label="Delete"
                          onClick={() => setDeleting(team)}
                        />
                      )}
                    </MenuContent>
                  </Menu>
                </div>
                <div className="flex min-h-6 items-center -space-x-1.5">
                  {team.member_ids.slice(0, 8).map((id) => {
                    const user = getUserDetails(id);
                    return (
                      <Link key={id} href={`/${workspaceSlug}/profile/${id}/assigned`} title={user?.display_name}>
                        <Avatar
                          size="md"
                          alt={user?.display_name ?? ""}
                          fallback={user?.display_name[0]?.toUpperCase()}
                          src={getFileURL(user?.avatar_url ?? "")}
                        />
                      </Link>
                    );
                  })}
                  {team.member_ids.length > 8 && (
                    <span className="pl-3 text-caption-md-medium text-tertiary">+{team.member_ids.length - 8}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className="text-body-sm-semibold text-primary">
            People <span className="font-normal text-tertiary">{peopleIds?.length}</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {peopleIds?.map((id) => (
              <Person
                key={id}
                id={id}
                workspaceSlug={workspaceSlug}
                onEdit={canEditPerson(id) ? () => setEditedId(id) : undefined}
              />
            ))}
          </div>
        </section>
      </div>
    </SectionPage>
  );
});
