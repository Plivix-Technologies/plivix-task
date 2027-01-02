/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { Checkbox } from "@makeplane/propel/components/checkbox";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import {
  AddOutline,
  ArchiveOutline,
  DeleteOutline,
  EditOutline,
  FlagOutline,
  LockOutline,
  MoreHorizontalOutline,
} from "@makeplane/propel/icons";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { cn, getFileURL, renderFormattedDate } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useAppRouter } from "@/hooks/use-app-router";
import { goalService } from "@/services/goal.service";
import type { TGoal, TTarget } from "@/services/goal.service";
import { showFailure } from "../form-dialog";
import { SectionPage } from "../section-page";
import { useHierarchy } from "../use-hierarchy";
import { GoalDialog } from "./goal-dialog";
import { ProgressCircle } from "./progress-circle";
import { TargetDialog } from "./target-dialog";
import { percentOf, useGoals } from "./use-goals";
import { EmptyArt } from "../motion/empty-art";

const NUMBER = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const amountOf = ({ type, unit }: TTarget, value: number) =>
  type === "money" ? `${unit} ${NUMBER.format(value)}`.trim() : NUMBER.format(value);

type RowProps = {
  workspaceSlug: string;
  target: TTarget;
  color: string;
  canEdit: boolean;
  onCurrent: (value: number) => void;
  onEdit: () => void;
  onDelete: () => void;
};

const TargetRow = observer(function TargetRow(props: RowProps) {
  const { workspaceSlug, target, color, canEdit, onCurrent, onEdit, onDelete } = props;
  const { lists } = useHierarchy(workspaceSlug);
  const { type, name, unit, current, end, progress } = target;
  const isNumber = type === "number" || type === "money";

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      {type === "done" && (
        <Checkbox
          checked={current > 0}
          disabled={!canEdit}
          onCheckedChange={(isChecked) => onCurrent(isChecked ? 1 : 0)}
          aria-label={`${name} is done`}
        />
      )}
      <div className="min-w-40 flex-1">
        <p className="text-body-sm-medium text-primary">{name}</p>
        {type === "tasks" && (
          <p className="flex flex-wrap gap-x-2 text-caption-md-regular text-tertiary">
            {lists
              .filter(({ id }) => target.list_ids.includes(id))
              .map((list) => (
                <Link
                  key={list.id}
                  href={`/${workspaceSlug}/projects/${list.project_id}/modules/${list.id}`}
                  className="hover:text-accent-primary hover:underline"
                >
                  {list.name}
                </Link>
              ))}
          </p>
        )}
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-layer-3">
          <div
            className="plivix-grow-x h-full rounded-full transition-[width] duration-700"
            style={{ width: `${progress * 100}%`, backgroundColor: color }}
          />
        </div>
      </div>
      <div className={cn("flex items-center gap-4", type !== "done" && "max-md:w-full")}>
        <div className="flex items-center gap-1.5 text-body-xs-regular text-secondary tabular-nums">
          {isNumber && canEdit ? (
            <input
              // Shows what the server has, also after someone else changed it
              key={current}
              type="number"
              step="any"
              aria-label={`${name}: now`}
              defaultValue={current}
              onBlur={(event) => {
                const value = event.target.value.trim();
                if (value && Number(value) !== current) onCurrent(Number(value));
                else event.target.value = String(current);
              }}
              onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
              className="h-8 w-24 rounded-md border border-subtle bg-surface-1 px-2 text-right text-body-xs-medium text-primary outline-none hover:border-strong focus:border-accent-strong"
            />
          ) : (
            type !== "done" && <span className="text-body-xs-medium text-primary">{amountOf(target, current)}</span>
          )}
          {type !== "done" && (
            <span>
              of {amountOf(target, end)} {type === "tasks" ? "tasks" : type === "number" && unit}
            </span>
          )}
        </div>
        <span className="ml-auto w-10 text-right text-body-xs-medium text-primary tabular-nums">
          {percentOf(progress)}%
        </span>
        {canEdit && (
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={MoreHorizontalOutline} />}
                  aria-label={`Options for ${name}`}
                />
              }
            />
            <MenuContent side="bottom" align="end">
              <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={onEdit} />
              <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={onDelete} />
            </MenuContent>
          </Menu>
        )}
      </div>
    </li>
  );
});

const Goal = observer(function Goal({ workspaceSlug, goal }: { workspaceSlug: string; goal: TGoal }) {
  const router = useAppRouter();
  const { getUserDetails } = useMember();
  const { put, refresh, canEdit: canEditGoal } = useGoals(workspaceSlug);
  const [isEditing, setIsEditing] = useState(false);
  const [isTargetOpen, setIsTargetOpen] = useState(false);
  const [target, setTarget] = useState<TTarget | undefined>();
  const [toDelete, setToDelete] = useState<"goal" | TTarget | undefined>();
  const canEdit = canEditGoal(goal);

  const run = async (request: Promise<TGoal>) => {
    try {
      put(await request);
    } catch (error) {
      showFailure(error);
      void refresh();
    }
  };
  const openTarget = (next?: TTarget) => {
    setTarget(next);
    setIsTargetOpen(true);
  };

  return (
    <SectionPage
      icon={<FlagOutline className="size-4 text-tertiary" />}
      title={goal.name}
      actions={
        canEdit && (
          <>
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              icon={<Icon icon={AddOutline} />}
              label="Target"
              onClick={() => openTarget()}
            />
            <Menu>
              <MenuTrigger
                render={
                  <IconButton
                    variant="ghost"
                    size="sm"
                    icon={<Icon icon={MoreHorizontalOutline} />}
                    aria-label="Goal options"
                  />
                }
              />
              <MenuContent side="bottom" align="end">
                <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={() => setIsEditing(true)} />
                <MenuItem
                  icon={<Icon icon={ArchiveOutline} />}
                  label={goal.is_archived ? "Take out of the archive" : "Archive"}
                  onClick={() =>
                    void run(goalService.updateGoal(workspaceSlug, goal.id, { is_archived: !goal.is_archived }))
                  }
                />
                <MenuSeparator />
                <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={() => setToDelete("goal")} />
              </MenuContent>
            </Menu>
          </>
        )
      }
    >
      <GoalDialog
        workspaceSlug={workspaceSlug}
        goal={goal}
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onSaved={put}
      />
      <TargetDialog
        workspaceSlug={workspaceSlug}
        goal={goal}
        target={target}
        isOpen={isTargetOpen}
        onClose={() => setIsTargetOpen(false)}
        onSaved={put}
      />
      <ConfirmDialog
        isOpen={!!toDelete}
        handleClose={() => setToDelete(undefined)}
        handleSubmit={async () => {
          setToDelete(undefined);
          if (toDelete !== "goal") {
            if (toDelete) await run(goalService.deleteTarget(workspaceSlug, goal.id, toDelete.id));
            return;
          }
          try {
            await goalService.deleteGoal(workspaceSlug, goal.id);
            router.push(`/${workspaceSlug}/goals`);
            void refresh();
          } catch (error) {
            showFailure(error);
          }
        }}
        isSubmitting={false}
        primaryButtonText={{ default: toDelete === "goal" ? "Delete goal" : "Delete target" }}
        title={toDelete === "goal" ? "Delete goal" : "Delete target"}
        content={`"${toDelete === "goal" ? goal.name : toDelete?.name}" will be deleted. Tasks and lists stay.`}
      />
      <div className="mx-auto flex max-w-3xl flex-col gap-6 p-5 md:p-8">
        <div className="flex items-start gap-5">
          <ProgressCircle progress={goal.progress} color={goal.color} size={96} />
          <div className="min-w-0 flex-1">
            <h2 className="text-heading-sm-semibold flex items-center gap-2 text-primary">
              {goal.name}
              {goal.is_private && <LockOutline aria-label="Private" className="size-4 shrink-0 text-tertiary" />}
            </h2>
            {goal.due_date && (
              <p className="mt-1 text-body-xs-regular text-secondary">Due {renderFormattedDate(goal.due_date)}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              {goal.owner_ids.map((id) => {
                const user = getUserDetails(id);
                return (
                  <span key={id} className="flex items-center gap-1.5 text-body-xs-regular text-secondary">
                    <Avatar
                      size="sm"
                      alt=""
                      fallback={user?.display_name[0]?.toUpperCase()}
                      src={getFileURL(user?.avatar_url ?? "")}
                    />
                    {user?.display_name ?? "Someone who left"}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        {goal.description && (
          <p className="text-body-sm-regular whitespace-pre-line text-secondary">{goal.description}</p>
        )}
        <section aria-label="Targets" className="flex flex-col gap-2">
          <h3 className="text-body-sm-semibold text-primary">Targets</h3>
          {goal.targets.length > 0 ? (
            <ul className="divide-y divide-subtle rounded-lg border border-subtle bg-surface-1">
              {goal.targets.map((row) => (
                <TargetRow
                  key={row.id}
                  workspaceSlug={workspaceSlug}
                  target={row}
                  color={goal.color}
                  canEdit={canEdit}
                  onCurrent={(current) =>
                    void run(goalService.updateTarget(workspaceSlug, goal.id, row.id, { current }))
                  }
                  onEdit={() => openTarget(row)}
                  onDelete={() => setToDelete(row)}
                />
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-strong px-4 py-8 text-center text-body-xs-regular text-secondary">
              <EmptyArt art="goal" />
              {canEdit ? "Add a target to see how far this goal is." : "This goal has no targets yet."}
            </div>
          )}
        </section>
      </div>
    </SectionPage>
  );
});

export const GoalPage = observer(function GoalPage(props: { workspaceSlug: string; goalId: string }) {
  const { workspaceSlug, goalId } = props;
  const { goals, error } = useGoals(workspaceSlug);
  const goal = goals?.find(({ id }) => id === goalId);
  if (goal) return <Goal key={goal.id} workspaceSlug={workspaceSlug} goal={goal} />;
  return (
    <SectionPage icon={<FlagOutline className="size-4 text-tertiary" />} title="Goals">
      <p className="p-5 text-body-xs-regular text-secondary">
        {goals
          ? "This goal is not there anymore, or it is private."
          : error
            ? "The goal could not be loaded. Check your connection."
            : "Loading…"}
      </p>
    </SectionPage>
  );
});
