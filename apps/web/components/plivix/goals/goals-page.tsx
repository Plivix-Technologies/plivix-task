/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { AddOutline, FlagOutline, LockOutline } from "@makeplane/propel/icons";
import { Loader } from "@plane/blocks/skeleton";
import { cn, getFileURL, renderFormattedDate } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useAppRouter } from "@/hooks/use-app-router";
import type { TGoal } from "@/services/goal.service";
import { SectionPage } from "../section-page";
import { GoalDialog } from "./goal-dialog";
import { EmptyArt } from "../motion/empty-art";
import { ProgressCircle } from "./progress-circle";
import { useGoals } from "./use-goals";

const GoalCard = observer(function GoalCard({ workspaceSlug, goal }: { workspaceSlug: string; goal: TGoal }) {
  const { getUserDetails } = useMember();
  return (
    <Link
      href={`/${workspaceSlug}/goals/${goal.id}`}
      className="flex items-center gap-4 rounded-lg border border-subtle bg-surface-1 p-4 outline-none hover:border-strong hover:shadow-raised-100 focus-visible:ring-2 focus-visible:ring-accent-strong"
    >
      <ProgressCircle progress={goal.progress} color={goal.color} />
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-1.5 text-body-sm-semibold text-primary">
          <span className="truncate">{goal.name}</span>
          {goal.is_private && <LockOutline aria-label="Private" className="size-3.5 shrink-0 text-tertiary" />}
        </h2>
        <p className="text-caption-md-regular text-tertiary">
          {goal.targets.length} {goal.targets.length === 1 ? "target" : "targets"}
          {goal.due_date && ` · Due ${renderFormattedDate(goal.due_date)}`}
        </p>
        <div className="mt-2 flex -space-x-1.5">
          {goal.owner_ids.slice(0, 6).map((id) => {
            const user = getUserDetails(id);
            return (
              <Avatar
                key={id}
                size="sm"
                alt={user?.display_name ?? ""}
                fallback={user?.display_name[0]?.toUpperCase()}
                src={getFileURL(user?.avatar_url ?? "")}
              />
            );
          })}
        </div>
      </div>
    </Link>
  );
});

export const GoalsPage = observer(function GoalsPage({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const { goals, error, put, refresh, isMine } = useGoals(workspaceSlug);
  const [isOpen, setIsOpen] = useState(false);
  const show = useSearchParams().get("show");
  const isArchive = show === "archived";
  const shown = goals?.filter((goal) => goal.is_archived === isArchive && (show !== "mine" || isMine(goal)));

  return (
    <SectionPage
      icon={<FlagOutline className="size-4 text-tertiary" />}
      title="Goals"
      actions={
        <Button
          variant="primary"
          size="md"
          stretch="auto"
          icon={<Icon icon={AddOutline} />}
          label="Goal"
          onClick={() => setIsOpen(true)}
        />
      }
    >
      <GoalDialog
        workspaceSlug={workspaceSlug}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={(goal) => {
          put(goal);
          router.push(`/${workspaceSlug}/goals/${goal.id}`);
        }}
      />
      <div className="mx-auto flex max-w-5xl flex-col gap-4 p-5 md:p-8">
        {goals?.some((goal) => goal.is_archived) && (
          <div className="flex gap-1 md:hidden">
            {[false, true].map((archive) => (
              <button
                key={String(archive)}
                type="button"
                aria-pressed={archive === isArchive}
                onClick={() => router.push(`/${workspaceSlug}/goals${archive ? "?show=archived" : ""}`)}
                className={cn(
                  "rounded-md px-3 py-1 text-body-xs-medium",
                  archive === isArchive ? "bg-accent-subtle text-accent-primary" : "text-secondary"
                )}
              >
                {archive ? "Archived" : "Active"}
              </button>
            ))}
          </div>
        )}
        {!!error && !goals && (
          <p role="alert" className="text-body-xs-regular text-secondary">
            The goals could not be loaded.{" "}
            <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
              Try again
            </button>
          </p>
        )}
        {!goals && !error && (
          <Loader className="grid gap-3 md:grid-cols-2">
            <Loader.Item height="104px" />
            <Loader.Item height="104px" />
          </Loader>
        )}
        {shown?.length === 0 && !!goals?.length && (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-body-xs-regular text-tertiary">
            <EmptyArt art="goal" />
            {isArchive
              ? "No archived goals."
              : show === "mine"
                ? "No goal has you as its owner."
                : "All goals are archived."}
          </div>
        )}
        {goals?.length === 0 && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-strong px-4 py-10 text-center hover:bg-layer-transparent-hover"
          >
            <EmptyArt art="goal" />
            <span className="mt-2 text-body-xs-medium text-primary">Set your first goal</span>
            <span className="text-caption-md-regular text-tertiary">
              Give it targets, such as a number, an amount or tasks that are done, and see how far you are.
            </span>
          </button>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          {shown?.map((goal) => (
            <GoalCard key={goal.id} workspaceSlug={workspaceSlug} goal={goal} />
          ))}
        </div>
      </div>
    </SectionPage>
  );
});
