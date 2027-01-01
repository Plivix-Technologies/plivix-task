/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { draggable, dropTargetForElements } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { observer } from "mobx-react";
import { useParams, usePathname, useRouter } from "next/navigation";
import {
  AddOutline,
  ArchiveOutline,
  CreateFolderOutline,
  CyclesOutline,
  DeleteOutline,
  EditOutline,
  FolderOpenOutline,
  FolderOutline,
  GridOutline,
  IntakeOutline,
  LinkOutline,
  ListOutline,
  LogOutOutline,
  MoreHorizontalOutline,
  PagesOutline,
  SettingsOutline,
  ShareAltOutline,
} from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuSubmenu,
  MenuSubmenuContent,
  MenuSubmenuTrigger,
  MenuTrigger,
} from "@makeplane/propel/components/menu";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import type { IModule } from "@plane/types";
import { copyUrlToClipboard, orderJoinedProjects } from "@plane/utils";
// components
import { ArchiveModuleModal, DeleteModuleModal } from "@/components/modules";
import { NameDialog } from "@/components/plivix/name-dialog";
import { SpaceAvatar } from "@/components/plivix/space-avatar";
import { useHierarchy } from "@/components/plivix/use-hierarchy";
import { useIsPhone } from "@/components/plivix/use-is-phone";
import { CreateProjectModal } from "@/components/project/create-project-modal";
import { LeaveProjectModal } from "@/components/project/leave-project-modal";
import { PublishProjectModal } from "@/components/project/publish-project/modal";
// hooks
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useModule } from "@/hooks/store/use-module";
import { useProject } from "@/hooks/store/use-project";
import { useUserPermissions } from "@/hooks/store/user";
import useLocalStorage from "@/hooks/use-local-storage";
import { plivixService } from "@/services/plivix.service";
import type { TFolder, THierarchyList } from "@/services/plivix.service";
import { SidebarRow } from "./row";

type TNaming = {
  title: string;
  description?: string;
  placeholder?: string;
  initialName?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<void>;
};

const failed = () =>
  setToast({ type: "error", title: "That didn't work", message: "Check your connection and try again." });

function MoreButton({ label }: { label: string }) {
  return (
    <MenuTrigger
      render={<IconButton variant="ghost" size="xs" icon={<Icon icon={MoreHorizontalOutline} />} aria-label={label} />}
    />
  );
}

/** Lists can be dragged into a folder or a space, and spaces above one another. */
const useDrop = (accepts: (data: Record<string, unknown>) => boolean, onDrop: (id: string) => void) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [isOver, setIsOver] = useState(false);
  const latest = useRef({ accepts, onDrop });
  latest.current = { accepts, onDrop };
  useEffect(() => {
    if (!ref.current) return;
    return dropTargetForElements({
      element: ref.current,
      canDrop: ({ source }) => latest.current.accepts(source.data),
      onDragEnter: () => setIsOver(true),
      onDragLeave: () => setIsOver(false),
      onDrop: ({ source, self, location }) => {
        setIsOver(false);
        if (location.current.dropTargets[0]?.element === self.element) latest.current.onDrop(String(source.data.id));
      },
    });
  }, []);
  return { ref, isOver };
};

type ListRowProps = {
  list: THierarchyList;
  folders: TFolder[];
  level: number;
  canEdit: boolean;
  onName: (naming: TNaming) => void;
  onMove: (listId: string, folderId: string | null) => void;
};

const ListRow = observer(function ListRow({ list, folders, level, canEdit, onName, onMove }: ListRowProps) {
  const { workspaceSlug: slug, moduleId } = useParams();
  const { fetchModuleDetails, updateModuleDetails } = useModule();
  const [details, setDetails] = useState<IModule | undefined>();
  const [dialog, setDialog] = useState<"archive" | "delete" | undefined>();
  const ref = useRef<HTMLDivElement | null>(null);
  const workspaceSlug = slug?.toString() ?? "";
  const href = `/${workspaceSlug}/projects/${list.project_id}/modules/${list.id}`;

  useEffect(() => {
    if (!ref.current || !canEdit) return;
    return draggable({
      element: ref.current,
      getInitialData: () => ({ type: "PLIVIX_LIST", id: list.id, projectId: list.project_id }),
    });
  }, [canEdit, list.id, list.project_id]);

  const open = async (name: "archive" | "delete") => {
    try {
      setDetails(await fetchModuleDetails(workspaceSlug, list.project_id, list.id));
      setDialog(name);
    } catch {
      failed();
    }
  };

  return (
    <>
      {details && dialog === "archive" && (
        <ArchiveModuleModal
          workspaceSlug={workspaceSlug}
          projectId={list.project_id}
          moduleId={list.id}
          isOpen
          handleClose={() => setDialog(undefined)}
        />
      )}
      {details && dialog === "delete" && (
        <DeleteModuleModal data={details} isOpen onClose={() => setDialog(undefined)} />
      )}
      <SidebarRow
        ref={ref}
        href={href}
        level={level}
        icon={<ListOutline className="size-4" />}
        label={list.name}
        count={list.total_issues}
        isActive={moduleId?.toString() === list.id}
        actions={
          <Menu>
            <MoreButton label={`Options for ${list.name}`} />
            <MenuContent side="bottom" align="start">
              {canEdit && (
                <MenuItem
                  icon={<Icon icon={EditOutline} />}
                  label="Rename"
                  onClick={() =>
                    onName({
                      title: "Rename list",
                      initialName: list.name,
                      submitLabel: "Rename",
                      onSubmit: async (name) => {
                        await updateModuleDetails(workspaceSlug, list.project_id, list.id, { name });
                      },
                    })
                  }
                />
              )}
              <MenuItem
                icon={<Icon icon={LinkOutline} />}
                label="Copy link"
                onClick={() => {
                  void copyUrlToClipboard(href).then(() => setToast({ type: "success", title: "Link copied" }));
                }}
              />
              {canEdit && (folders.length > 0 || list.folder_id) && (
                <MenuSubmenu>
                  <MenuSubmenuTrigger icon={<Icon icon={FolderOutline} />} label="Move to" />
                  <MenuSubmenuContent>
                    {folders
                      .filter((folder) => folder.id !== list.folder_id)
                      .map((folder) => (
                        <MenuItem key={folder.id} label={folder.name} onClick={() => onMove(list.id, folder.id)} />
                      ))}
                    {list.folder_id && <MenuItem label="Out of the folder" onClick={() => onMove(list.id, null)} />}
                  </MenuSubmenuContent>
                </MenuSubmenu>
              )}
              {canEdit && (
                <>
                  <MenuSeparator />
                  <MenuItem
                    icon={<Icon icon={ArchiveOutline} />}
                    label="Archive"
                    onClick={() => void open("archive")}
                  />
                  <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={() => void open("delete")} />
                </>
              )}
            </MenuContent>
          </Menu>
        }
      />
    </>
  );
});

type FolderRowProps = {
  folder: TFolder;
  lists: THierarchyList[];
  folders: TFolder[];
  canEdit: boolean;
  onName: (naming: TNaming) => void;
  onMove: (listId: string, folderId: string | null) => void;
  onNewList: (folder: TFolder) => void;
  onChanged: () => void;
};

const FolderRow = observer(function FolderRow(props: FolderRowProps) {
  const { folder, lists, folders, canEdit, onName, onMove, onNewList, onChanged } = props;
  const { workspaceSlug: slug, moduleId } = useParams();
  const { storedValue, setValue } = useLocalStorage<boolean>(`plivix_folder_${folder.id}`, true);
  const [isDeleting, setIsDeleting] = useState(false);
  const isOpen = storedValue ?? true;
  const workspaceSlug = slug?.toString() ?? "";
  const { ref, isOver } = useDrop(
    (data) => canEdit && data.type === "PLIVIX_LIST" && data.projectId === folder.project_id,
    (listId) => onMove(listId, folder.id)
  );

  return (
    <>
      <ConfirmDialog
        isOpen={isDeleting}
        handleClose={() => setIsDeleting(false)}
        handleSubmit={async () => {
          try {
            await plivixService.deleteFolder(workspaceSlug, folder);
            setIsDeleting(false);
            onChanged();
          } catch {
            failed();
          }
        }}
        isSubmitting={false}
        primaryButtonText={{ default: "Delete folder" }}
        title="Delete folder"
        content={`"${folder.name}" will be deleted. Its lists and tasks stay in the space.`}
      />
      <SidebarRow
        ref={ref}
        href={`/${workspaceSlug}/projects/${folder.project_id}/issues`}
        level={1}
        icon={isOpen ? <FolderOpenOutline className="size-4" /> : <FolderOutline className="size-4" />}
        label={folder.name}
        isDropTarget={isOver}
        isActive={!isOpen && lists.some((list) => list.id === moduleId?.toString())}
        isOpen={isOpen}
        onToggle={() => setValue(!isOpen)}
        onClick={() => setValue(!isOpen)}
        actions={
          canEdit && (
            <>
              <Menu>
                <MoreButton label={`Options for ${folder.name}`} />
                <MenuContent side="bottom" align="start">
                  <MenuItem
                    icon={<Icon icon={EditOutline} />}
                    label="Rename"
                    onClick={() =>
                      onName({
                        title: "Rename folder",
                        initialName: folder.name,
                        submitLabel: "Rename",
                        onSubmit: async (name) => {
                          await plivixService.updateFolder(workspaceSlug, folder, { name });
                          onChanged();
                        },
                      })
                    }
                  />
                  <MenuSeparator />
                  <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={() => setIsDeleting(true)} />
                </MenuContent>
              </Menu>
              <IconButton
                variant="ghost"
                size="xs"
                icon={<Icon icon={AddOutline} />}
                aria-label={`New list in ${folder.name}`}
                onClick={() => onNewList(folder)}
              />
            </>
          )
        }
      />
      {isOpen &&
        lists.map((list) => (
          <ListRow
            key={list.id}
            list={list}
            folders={folders}
            level={2}
            canEdit={canEdit}
            onName={onName}
            onMove={onMove}
          />
        ))}
    </>
  );
});

type SpaceProps = {
  projectId: string;
  folders: TFolder[];
  lists: THierarchyList[];
  onName: (naming: TNaming) => void;
  onMove: (projectId: string, listId: string, folderId: string | null) => void;
  onReorder: (sourceId: string, destinationId: string) => void;
  onChanged: () => void;
};

const Space = observer(function Space(props: SpaceProps) {
  const { projectId, folders, lists, onName, onMove, onReorder, onChanged } = props;
  const { workspaceSlug: slug, projectId: currentProjectId } = useParams();
  const pathname = usePathname();
  const router = useRouter();
  const { getPartialProjectById, updateProject } = useProject();
  const isPhone = useIsPhone();
  const { createModule } = useModule();
  const { allowPermissions } = useUserPermissions();
  const { getIsProjectListOpen, toggleProjectListOpen } = useCommandPalette();
  const [dialog, setDialog] = useState<"publish" | "leave" | undefined>();
  const workspaceSlug = slug?.toString() ?? "";
  const project = getPartialProjectById(projectId);
  const isCurrent = currentProjectId?.toString() === projectId;
  const isOpen = getIsProjectListOpen(projectId);

  const can = (...roles: EUserPermissions[]) =>
    allowPermissions(roles, EUserPermissionsLevel.PROJECT, workspaceSlug, projectId);
  const isAdmin = can(EUserPermissions.ADMIN);
  const canEdit = can(EUserPermissions.ADMIN, EUserPermissions.MEMBER);

  const { ref, isOver } = useDrop(
    (data) =>
      (canEdit && data.type === "PLIVIX_LIST" && data.projectId === projectId) ||
      (data.type === "PLIVIX_SPACE" && data.id !== projectId),
    (id) => (lists.some((list) => list.id === id) ? onMove(projectId, id, null) : onReorder(id, projectId))
  );

  useEffect(() => {
    if (!ref.current) return;
    return draggable({
      element: ref.current,
      getInitialData: () => ({ type: "PLIVIX_SPACE", id: projectId }),
    });
  }, [ref, projectId]);

  useEffect(() => {
    if (isCurrent) toggleProjectListOpen(projectId, true);
  }, [isCurrent, projectId, toggleProjectListOpen]);

  if (!project) return null;

  const base = `/${workspaceSlug}/projects/${projectId}`;

  const newList = (folder?: TFolder) =>
    onName({
      title: "Create list",
      description: `In ${project.name}${folder ? ` / ${folder.name}` : ""}. A list holds tasks, such as a client or a campaign.`,
      placeholder: "e.g. Website, Marketing plan",
      submitLabel: "Create",
      onSubmit: async (name) => {
        if (!project.module_view) {
          if (!isAdmin) throw new Error("Ask an admin of this space to turn on lists.");
          await updateProject(workspaceSlug, projectId, { module_view: true });
        }
        const list = await createModule(workspaceSlug, projectId, { name });
        if (folder) await plivixService.moveList(workspaceSlug, projectId, list.id, folder.id);
        onChanged();
        router.push(`${base}/modules/${list.id}`);
      },
    });

  const newFolder = () =>
    onName({
      title: "Create folder",
      description: `In ${project.name}. A folder keeps related lists together.`,
      placeholder: "e.g. Clients",
      submitLabel: "Create",
      onSubmit: async (name) => {
        await plivixService.createFolder(workspaceSlug, projectId, name);
        toggleProjectListOpen(projectId, true);
        onChanged();
      },
    });

  return (
    <>
      <PublishProjectModal isOpen={dialog === "publish"} projectId={projectId} onClose={() => setDialog(undefined)} />
      <LeaveProjectModal project={project} isOpen={dialog === "leave"} onClose={() => setDialog(undefined)} />
      <SidebarRow
        ref={ref}
        href={`${base}/issues`}
        icon={<SpaceAvatar id={project.id} name={project.name} logo={project.logo_props} />}
        label={project.name}
        isPrivate={project.network === 0}
        isActive={isCurrent && (pathname.includes(`${base}/issues`) || !isOpen)}
        isDropTarget={isOver}
        isOpen={isOpen}
        onToggle={() => toggleProjectListOpen(projectId, !isOpen)}
        actions={
          <>
            <Menu>
              <MoreButton label={`Options for ${project.name}`} />
              <MenuContent side="bottom" align="start">
                {isPhone && canEdit && (
                  <>
                    <MenuItem icon={<Icon icon={ListOutline} />} label="New list" onClick={() => newList()} />
                    <MenuItem icon={<Icon icon={CreateFolderOutline} />} label="New folder" onClick={newFolder} />
                    <MenuSeparator />
                  </>
                )}
                <MenuItem
                  icon={<Icon icon={LinkOutline} />}
                  label="Copy link"
                  onClick={() => {
                    void copyUrlToClipboard(`${base}/issues`).then(() =>
                      setToast({ type: "success", title: "Link copied" })
                    );
                  }}
                />
                {isAdmin && (
                  <MenuItem
                    icon={<Icon icon={ShareAltOutline} />}
                    label="Sharing"
                    onClick={() => setDialog("publish")}
                  />
                )}
                {canEdit && (
                  <MenuItem
                    icon={<Icon icon={ArchiveOutline} />}
                    label="Archived"
                    onClick={() => router.push(`${base}/archives/issues`)}
                  />
                )}
                <MenuItem
                  icon={<Icon icon={SettingsOutline} />}
                  label="Space settings"
                  onClick={() => router.push(`/${workspaceSlug}/settings/projects/${projectId}`)}
                />
                <MenuSeparator />
                <MenuItem icon={<Icon icon={LogOutOutline} />} label="Leave space" onClick={() => setDialog("leave")} />
              </MenuContent>
            </Menu>
            {canEdit && !isPhone && (
              <Menu>
                <MenuTrigger
                  render={
                    <IconButton
                      variant="ghost"
                      size="xs"
                      icon={<Icon icon={AddOutline} />}
                      aria-label={`Create in ${project.name}`}
                    />
                  }
                />
                <MenuContent side="bottom" align="start">
                  <MenuItem icon={<Icon icon={ListOutline} />} label="List" onClick={() => newList()} />
                  <MenuItem icon={<Icon icon={CreateFolderOutline} />} label="Folder" onClick={newFolder} />
                  {project.page_view && (
                    <MenuItem
                      icon={<Icon icon={PagesOutline} />}
                      label="Doc"
                      onClick={() => router.push(`${base}/pages`)}
                    />
                  )}
                  {project.cycle_view && (
                    <MenuItem
                      icon={<Icon icon={CyclesOutline} />}
                      label="Sprint"
                      onClick={() => router.push(`${base}/cycles`)}
                    />
                  )}
                </MenuContent>
              </Menu>
            )}
          </>
        }
      />
      {isOpen && (
        <>
          {folders.map((folder) => (
            <FolderRow
              key={folder.id}
              folder={folder}
              folders={folders}
              lists={lists.filter((list) => list.folder_id === folder.id)}
              canEdit={canEdit}
              onName={onName}
              onMove={(listId, folderId) => onMove(projectId, listId, folderId)}
              onNewList={newList}
              onChanged={onChanged}
            />
          ))}
          {lists
            .filter((list) => !list.folder_id)
            .map((list) => (
              <ListRow
                key={list.id}
                list={list}
                folders={folders}
                level={1}
                canEdit={canEdit}
                onName={onName}
                onMove={(listId, folderId) => onMove(projectId, listId, folderId)}
              />
            ))}
          {project.cycle_view && canEdit && (
            <SidebarRow
              href={`${base}/cycles`}
              level={1}
              icon={<CyclesOutline className="size-4" />}
              label="Sprints"
              isActive={pathname.includes(`${base}/cycles`)}
            />
          )}
          {project.page_view && (
            <SidebarRow
              href={`${base}/pages`}
              level={1}
              icon={<PagesOutline className="size-4" />}
              label="Docs"
              isActive={pathname.includes(`${base}/pages`)}
            />
          )}
          {project.inbox_view && (
            <SidebarRow
              href={`${base}/intake`}
              level={1}
              icon={<IntakeOutline className="size-4" />}
              label="Requests"
              isActive={pathname.includes(`${base}/intake`)}
            />
          )}
          {canEdit && lists.length === 0 && (
            <button
              type="button"
              onClick={() => newList()}
              className="flex h-7 items-center gap-2 rounded-md pl-6 text-left text-body-sm-regular text-tertiary hover:bg-layer-transparent-hover hover:text-secondary"
            >
              <AddOutline className="size-4" />
              New list
            </button>
          )}
        </>
      )}
    </>
  );
});

/** The Spaces part of the sidebar: spaces, with folders and lists inside. */
export const SpacesTree = observer(function SpacesTree({ hasTitle = true }: { hasTitle?: boolean }) {
  const { workspaceSlug: slug } = useParams();
  const pathname = usePathname();
  const workspaceSlug = slug?.toString() ?? "";
  const { folders, lists, mutate } = useHierarchy(workspaceSlug);
  const { joinedProjectIds, getPartialProjectById, updateProjectView } = useProject();
  const { allowPermissions } = useUserPermissions();
  const [naming, setNaming] = useState<TNaming | undefined>();
  const [isNamingOpen, setIsNamingOpen] = useState(false);
  const [isCreatingSpace, setIsCreatingSpace] = useState(false);
  const canCreate = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE
  );

  const move = async (projectId: string, listId: string, folderId: string | null) => {
    const moved = lists.map((list) => (list.id === listId ? { ...list, folder_id: folderId } : list));
    try {
      await mutate({ folders, lists: moved }, { revalidate: false });
      await plivixService.moveList(workspaceSlug, projectId, listId, folderId);
    } catch {
      failed();
    }
    void mutate();
  };

  const reorder = (sourceId: string, destinationId: string) => {
    const spaces = joinedProjectIds.flatMap((id) => getPartialProjectById(id) ?? []);
    const order = orderJoinedProjects(
      joinedProjectIds.indexOf(sourceId),
      joinedProjectIds.indexOf(destinationId),
      sourceId,
      spaces
    );
    if (order !== undefined) updateProjectView(workspaceSlug, sourceId, { sort_order: order }).catch(failed);
  };

  return (
    <section aria-label="Spaces" className="flex flex-col gap-0.5 max-md:gap-0">
      <CreateProjectModal
        isOpen={isCreatingSpace}
        onClose={() => setIsCreatingSpace(false)}
        workspaceSlug={workspaceSlug}
      />
      {naming && <NameDialog {...naming} isOpen={isNamingOpen} onClose={() => setIsNamingOpen(false)} />}
      {hasTitle && (
        <div className="group/spaces flex h-7 items-center justify-between pr-1 pl-2">
          <h2 className="text-body-xs-medium text-tertiary">Spaces</h2>
          {canCreate && (
            <IconButton
              variant="ghost"
              size="xs"
              icon={<Icon icon={AddOutline} />}
              aria-label="New space"
              onClick={() => setIsCreatingSpace(true)}
            />
          )}
        </div>
      )}
      <SidebarRow
        href={`/${workspaceSlug}/workspace-views/all-issues`}
        icon={<GridOutline className="size-4" />}
        label="All tasks"
        isActive={pathname.includes("/workspace-views/")}
      />
      {joinedProjectIds.map((projectId) => (
        <Space
          key={projectId}
          projectId={projectId}
          folders={folders.filter((folder) => folder.project_id === projectId)}
          lists={lists.filter((list) => list.project_id === projectId)}
          onName={(next) => {
            setNaming(next);
            setIsNamingOpen(true);
          }}
          onMove={(...args) => void move(...args)}
          onReorder={reorder}
          onChanged={() => void mutate()}
        />
      ))}
      {canCreate && (
        <button
          type="button"
          onClick={() => setIsCreatingSpace(true)}
          className="flex h-8 items-center gap-2 rounded-md pl-2 text-left text-body-sm-regular text-tertiary hover:bg-layer-transparent-hover hover:text-secondary max-md:hidden md:h-7"
        >
          <AddOutline className="size-4" />
          New space
        </button>
      )}
    </section>
  );
});
