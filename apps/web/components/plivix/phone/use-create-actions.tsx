/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import {
  BuildingOutline,
  ChatOutline,
  ClockOutline,
  FlagOutline,
  GridOutline,
  HashOutline,
  ListOutline,
  PagesOutline,
  PresentationOutline,
  StickyNoteOutline,
  TickCircleOutline,
} from "@makeplane/propel/icons";
import { setToast } from "@plane/blocks/toast";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { EPageAccess } from "@plane/types";
import { useStickyOperations } from "@/components/stickies/sticky/use-operations";
import { useCommandPalette } from "@/hooks/store/use-command-palette";
import { useModule } from "@/hooks/store/use-module";
import { useProject } from "@/hooks/store/use-project";
import { useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { ProjectPageService } from "@/services/page/project-page.service";
import { useNewChat } from "../chat/use-new-chat";
import { GoalDialog } from "../goals/goal-dialog";
import { NameDialog } from "../name-dialog";
import { TIME_TRACKING_URL } from "../time/monitor";
import { WhiteboardDialog } from "../whiteboards/whiteboard-dialog";

const pageService = new ProjectPageService();
const ICON = "size-5.5";

export type TCreateAction = {
  label: string;
  about: string;
  color: string;
  icon: ReactNode;
  /** Opens in the browser, which allows it only right after a tap */
  href?: string;
  /** Without one the sheet asks for the space first */
  run?: () => void;
  runIn?: (spaceId: string) => void;
};

/** What a person can make from the plus on a phone. Use it in a component wrapped in `observer`. */
export const useCreateActions = (workspaceSlug: string) => {
  const router = useAppRouter();
  const { toggleCreateIssueModal, toggleCreateProjectModal } = useCommandPalette();
  const { joinedProjectIds, getPartialProjectById, updateProject } = useProject();
  const { createModule } = useModule();
  const { allowPermissions } = useUserPermissions();
  const { stickyOperations } = useStickyOperations({ workspaceSlug });
  const { newChannel, newMessage, dialog: chatDialog } = useNewChat(workspaceSlug);
  const [dialog, setDialog] = useState<"goal" | "whiteboard" | undefined>();
  const [listSpace, setListSpace] = useState<string | undefined>();

  const base = `/${workspaceSlug}`;
  const isIn = (spaceId: string, ...roles: EUserPermissions[]) =>
    allowPermissions(roles, EUserPermissionsLevel.PROJECT, workspaceSlug, spaceId);
  const spaces = joinedProjectIds
    .filter((id) => isIn(id, EUserPermissions.ADMIN, EUserPermissions.MEMBER))
    .flatMap((id) => getPartialProjectById(id) ?? []);

  const createDoc = async (spaceId: string) => {
    try {
      const page = await pageService.create(workspaceSlug, spaceId, { access: EPageAccess.PUBLIC });
      router.push(`${base}/projects/${spaceId}/pages/${page.id}`);
    } catch {
      setToast({ type: "error", title: "Doc not created", message: "Check your connection and try again." });
    }
  };

  const createList = async (name: string) => {
    const space = listSpace ? getPartialProjectById(listSpace) : undefined;
    if (!space) return;
    if (!space.module_view) {
      if (!isIn(space.id, EUserPermissions.ADMIN)) throw new Error("Ask an admin of this space to turn on lists.");
      await updateProject(workspaceSlug, space.id, { module_view: true });
    }
    const list = await createModule(workspaceSlug, space.id, { name });
    router.push(`${base}/projects/${space.id}/modules/${list.id}`);
  };

  const inSpace: TCreateAction[] = [
    {
      label: "Doc",
      about: "Write and share anything",
      color: "#339af0",
      icon: <PagesOutline className={ICON} />,
      runIn: (spaceId) => void createDoc(spaceId),
    },
    {
      label: "List",
      about: "Tasks that belong together",
      color: "#868e96",
      icon: <ListOutline className={ICON} />,
      runIn: setListSpace,
    },
  ];
  const actions: TCreateAction[] = [
    {
      label: "Chat message",
      about: "Write to one or more people",
      color: "#0ca678",
      icon: <ChatOutline className={ICON} />,
      run: newMessage,
    },
    {
      label: "Meeting",
      about: "Meet in a room of the office",
      color: "#2f9e44",
      icon: <BuildingOutline className={ICON} />,
      run: () => router.push(`${base}/office`),
    },
    ...(joinedProjectIds.length
      ? [
          {
            label: "Task",
            about: "Work with a person, a date and a priority",
            color: "#5b4bd1",
            icon: <TickCircleOutline className={ICON} />,
            run: () => toggleCreateIssueModal(true),
          },
        ]
      : []),
    ...(TIME_TRACKING_URL
      ? [
          {
            label: "Track time",
            about: "See the time that you worked",
            color: "#f76707",
            icon: <ClockOutline className={ICON} />,
            href: `${TIME_TRACKING_URL}/sso?next=/start`,
          },
        ]
      : []),
    ...(spaces.length ? inSpace.slice(0, 1) : []),
    {
      label: "Note",
      about: "Keep a thought for yourself",
      color: "#f0b400",
      icon: <StickyNoteOutline className={ICON} />,
      run: () => {
        void stickyOperations.create();
        router.push(`${base}/stickies`);
      },
    },
    ...(spaces.length ? inSpace.slice(1) : []),
    {
      label: "Space",
      about: "The work of a team or a department",
      color: "#5b7cfa",
      icon: <GridOutline className={ICON} />,
      run: () => toggleCreateProjectModal(true),
    },
    {
      label: "Channel",
      about: "Talk about one subject with everyone",
      color: "#0ea5a4",
      icon: <HashOutline className={ICON} />,
      run: newChannel,
    },
    {
      label: "Goal",
      about: "What you want to reach, and how far you are",
      color: "#d6336c",
      icon: <FlagOutline className={ICON} />,
      run: () => setDialog("goal"),
    },
    {
      label: "Whiteboard",
      about: "Draw and plan together",
      color: "#b8860b",
      icon: <PresentationOutline className={ICON} />,
      run: () => setDialog("whiteboard"),
    },
  ];

  return {
    actions,
    spaces,
    dialogs: (
      <>
        {chatDialog}
        <GoalDialog
          workspaceSlug={workspaceSlug}
          isOpen={dialog === "goal"}
          onClose={() => setDialog(undefined)}
          onSaved={({ id }) => router.push(`${base}/goals/${id}`)}
        />
        <WhiteboardDialog
          workspaceSlug={workspaceSlug}
          canSetPrivate
          isOpen={dialog === "whiteboard"}
          onClose={() => setDialog(undefined)}
          onSaved={({ id }) => router.push(`${base}/whiteboards/${id}`)}
        />
        <NameDialog
          isOpen={!!listSpace}
          onClose={() => setListSpace(undefined)}
          title="Create list"
          description={`In ${getPartialProjectById(listSpace)?.name ?? "a space"}. A list holds tasks, such as a client or a campaign.`}
          placeholder="e.g. Website, Marketing plan"
          submitLabel="Create"
          onSubmit={createList}
        />
      </>
    ),
  };
};
