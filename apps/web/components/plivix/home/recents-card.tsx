/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { StateGroupIcon } from "@plane/blocks/icons";
import { Logo } from "@plane/blocks/emoji-icon-picker";
import { PagesOutline } from "@makeplane/propel/icons";
import type { TActivityEntityData, TIssueEntityData, TPageEntityData, TProjectEntityData } from "@plane/types";
import { useProject } from "@/hooks/store/use-project";
import { useProjectState } from "@/hooks/store/use-project-state";
import { WorkspaceService } from "@/services/workspace.service";
import { SpaceAvatar } from "../space-avatar";
import { HomeCard, HomeCardEmpty, HomeRow } from "./card";

const workspaceService = new WorkspaceService();

type Props = { workspaceSlug: string; openTask: (projectId: string, issueId: string) => void };

/** What the person opened last: tasks, docs and spaces. */
export const Recents = observer(function Recents({ workspaceSlug, openTask, limit }: Props & { limit?: number }) {
  const router = useRouter();
  const { getProjectById } = useProject();
  const { getStateById } = useProjectState();
  const { data: recents } = useSWR(`PLIVIX_RECENTS_${workspaceSlug}`, () =>
    workspaceService.fetchWorkspaceRecents(workspaceSlug)
  );

  const spaceName = (projectId?: string) => {
    const name = getProjectById(projectId)?.name;
    return name ? `· in ${name}` : undefined;
  };

  const renderRow = ({ id, entity_name, entity_data }: TActivityEntityData) => {
    if (entity_name === "issue") {
      const task = entity_data as TIssueEntityData;
      const status = getStateById(task.state);
      return (
        <HomeRow
          key={id}
          icon={<StateGroupIcon stateGroup={status?.group ?? "backlog"} color={status?.color} size="md" />}
          name={task.name}
          detail={spaceName(task.project_id)}
          onClick={() => openTask(task.project_id, task.id)}
        />
      );
    }
    if (entity_name === "project") {
      const space = entity_data as TProjectEntityData;
      return (
        <HomeRow
          key={id}
          icon={<SpaceAvatar id={space.id} name={space.name} logo={space.logo_props} size={18} />}
          name={space.name}
          onClick={() => router.push(`/${workspaceSlug}/projects/${space.id}/issues`)}
        />
      );
    }
    const doc = entity_data as TPageEntityData;
    return (
      <HomeRow
        key={id}
        icon={
          doc.logo_props?.in_use ? (
            <Logo logo={doc.logo_props} size={16} type="lucide" />
          ) : (
            <PagesOutline className="size-4 text-tertiary" />
          )
        }
        name={doc.name || "Untitled"}
        detail={spaceName(doc.project_id)}
        onClick={() =>
          router.push(
            doc.project_id
              ? `/${workspaceSlug}/projects/${doc.project_id}/pages/${doc.id}`
              : `/${workspaceSlug}/pages/${doc.id}`
          )
        }
      />
    );
  };

  const rows = recents?.filter(({ entity_data }) => entity_data);
  return (
    <>
      {rows?.length === 0 && (
        <HomeCardEmpty art="recent">The tasks, docs and spaces you open will show here.</HomeCardEmpty>
      )}
      {rows?.slice(0, limit).map(renderRow)}
    </>
  );
});

export const RecentsCard = ({ className, ...props }: Props & { className?: string }) => (
  <HomeCard title="Recents" className={className}>
    <Recents {...props} />
  </HomeCard>
);
