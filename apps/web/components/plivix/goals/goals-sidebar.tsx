/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams, useSearchParams } from "next/navigation";
import { ArchiveOutline, FlagOutline, UserOutline } from "@makeplane/propel/icons";
import { useAppRouter } from "@/hooks/use-app-router";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { GoalDialog } from "./goal-dialog";
import { percentOf, useGoals } from "./use-goals";

export const GoalsSidebar = observer(function GoalsSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const goalId = useParams().goalId?.toString();
  const show = useSearchParams().get("show");
  const { goals, put, isMine } = useGoals(workspaceSlug);
  const [isOpen, setIsOpen] = useState(false);
  const url = `/${workspaceSlug}/goals`;
  const active = goals?.filter((goal) => !goal.is_archived) ?? [];
  const archived = goals?.filter((goal) => goal.is_archived) ?? [];

  return (
    <SectionSidebar title="Goals" create={{ label: "New goal", onClick: () => setIsOpen(true) }}>
      <GoalDialog
        workspaceSlug={workspaceSlug}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={(goal) => {
          put(goal);
          router.push(`${url}/${goal.id}`);
        }}
      />
      <div className="flex flex-col gap-0.5">
        <SidebarRow
          href={url}
          icon={<FlagOutline className="size-4" />}
          label="All goals"
          count={active.length}
          isActive={!goalId && !show}
        />
        <SidebarRow
          href={`${url}?show=mine`}
          icon={<UserOutline className="size-4" />}
          label="My goals"
          count={active.filter(isMine).length}
          isActive={!goalId && show === "mine"}
        />
        <SidebarRow
          href={`${url}?show=archived`}
          icon={<ArchiveOutline className="size-4" />}
          label="Archived"
          count={archived.length}
          isActive={!goalId && show === "archived"}
        />
      </div>
      <SidebarGroup id="goals" title="Goals">
        {active.map((goal) => (
          <SidebarRow
            key={goal.id}
            href={`${url}/${goal.id}`}
            icon={<span className="size-2.5 rounded-full" style={{ backgroundColor: goal.color }} />}
            label={goal.name}
            note={`${percentOf(goal.progress)}%`}
            isActive={goalId === goal.id}
          />
        ))}
        {goals && !active.length && <SidebarNote>No goals yet</SidebarNote>}
      </SidebarGroup>
    </SectionSidebar>
  );
});
