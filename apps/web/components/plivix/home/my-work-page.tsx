/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { TickCircleOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { IssuePeekOverview } from "@/components/issues/peek-overview";
import { SectionPage } from "../section-page";
import { useMyTasks } from "../use-my-tasks";
import { AgendaCard } from "./agenda-card";
import { MyWorkCard } from "./my-work-card";
import { RecentsCard } from "./recents-card";

/** On a phone the cards need the whole width */
const EDGE_TO_EDGE = "max-md:rounded-none max-md:border-x-0 max-md:shadow-none";

export const MyWorkPage = observer(function MyWorkPage({ workspaceSlug }: { workspaceSlug: string }) {
  const { tasks, error, isDone, openTask } = useMyTasks(workspaceSlug);
  return (
    <SectionPage icon={<TickCircleOutline className="size-4 text-tertiary" />} title="My Work">
      <IssuePeekOverview />
      <div className="flex min-h-full flex-col gap-3 bg-layer-1 p-3 max-md:gap-2 max-md:p-0">
        {error && <p className="text-body-xs-regular text-danger-primary">Your tasks could not be loaded.</p>}
        <MyWorkCard
          title="Tasks"
          tasks={tasks}
          isDone={isDone}
          openTask={openTask}
          className={cn("h-auto min-h-60", EDGE_TO_EDGE)}
        />
        <AgendaCard
          workspaceSlug={workspaceSlug}
          tasks={tasks}
          openTask={openTask}
          className={cn("h-auto min-h-52", EDGE_TO_EDGE)}
        />
        <RecentsCard
          workspaceSlug={workspaceSlug}
          openTask={openTask}
          className={cn("h-auto min-h-40", EDGE_TO_EDGE)}
        />
      </div>
    </SectionPage>
  );
});
