/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import type { Dispatch, MouseEvent, SetStateAction } from "react";
import { useEffect, useRef } from "react";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/combine";
import { draggable } from "@atlaskit/pragmatic-drag-and-drop/element/adapter";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { AttachOutline, ChevronRightOutline, LinkOutline, SubWorkItemsOutline } from "@makeplane/propel/icons";
// types
import { setToast } from "@plane/blocks/toast";
import { Tooltip } from "@makeplane/propel/components/tooltip";
import type { TIssue, IIssueDisplayProperties, TIssueMap } from "@plane/types";
import { EIssueServiceType } from "@plane/types";
// ui
import { ControlLink, Row } from "@plane/blocks/layout";
import { Spinner } from "@plane/blocks/spinner";
import { cn, generateWorkItemLink } from "@plane/utils";
// components
import { MultipleSelectEntityAction } from "@/components/core/multiple-select";
import { LabelSelect } from "@/components/dropdowns/label/label-select";
import { StateSelect } from "@/components/dropdowns/state/state-select";
import { IssueProperties } from "@/components/issues/issue-layouts/properties";
import { IssueIdentifier } from "@/components/issues/issue-detail/issue-identifier";
import { FieldCells, useListColumns } from "@/components/plivix/list/columns";
import { TaskBadges } from "@/components/plivix/list/task-badges";
import { TaskTags } from "@/components/plivix/list/task-tags";
// hooks
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useProject } from "@/hooks/store/use-project";
import type { TSelectionHelper } from "@/hooks/use-multiple-select";
import { usePlatformOS } from "@/hooks/use-platform-os";
import { getExpandedBlockKey, persistIssueBlockExpandedState } from "./expanded-issues-storage";
import type { TRenderQuickActions } from "./list-view-types";

// parents whose sub-work items were requested since the page loaded, by an expand click or by a restored row
const requestedSubIssues = new Set<string>();

/** Keeps a press on a picker from opening the task */
const stopRowClick = (e: MouseEvent) => {
  e.stopPropagation();
  e.preventDefault();
};

interface IssueBlockProps {
  issueId: string;
  issuesMap: TIssueMap;
  groupId: string;
  updateIssue: ((projectId: string | null, issueId: string, data: Partial<TIssue>) => Promise<void>) | undefined;
  quickActions: TRenderQuickActions;
  displayProperties: IIssueDisplayProperties | undefined;
  canEditProperties: (projectId: string | undefined) => boolean;
  nestingLevel: number;
  spacingLeft?: number;
  isExpanded: boolean;
  setExpanded: Dispatch<SetStateAction<boolean>>;
  selectionHelpers: TSelectionHelper;
  isCurrentBlockDragging: boolean;
  setIsCurrentBlockDragging: React.Dispatch<React.SetStateAction<boolean>>;
  canDrag: boolean;
  isEpic?: boolean;
}

export const IssueBlock = observer(function IssueBlock(props: IssueBlockProps) {
  const {
    issuesMap,
    issueId,
    groupId,
    updateIssue,
    quickActions,
    displayProperties,
    canEditProperties,
    nestingLevel,
    spacingLeft = 14,
    isExpanded,
    setExpanded,
    selectionHelpers,
    isCurrentBlockDragging,
    setIsCurrentBlockDragging,
    canDrag,
    isEpic = false,
  } = props;
  // ref
  const issueRef = useRef<HTMLDivElement | null>(null);
  // router
  const { workspaceSlug: routerWorkspaceSlug, projectId: routerProjectId } = useParams();
  const workspaceSlug = routerWorkspaceSlug?.toString();
  const projectId = routerProjectId?.toString();
  // hooks
  const { getProjectIdentifierById } = useProject();
  const {
    getIsIssuePeeked,
    peekIssue,
    setPeekIssue,
    subIssues: subIssuesStore,
  } = useIssueDetail(isEpic ? EIssueServiceType.EPICS : EIssueServiceType.ISSUES);

  const handleIssuePeekOverview = (issue: TIssue) =>
    workspaceSlug &&
    issue &&
    issue.project_id &&
    issue.id &&
    !getIsIssuePeeked(issue.id) &&
    setPeekIssue({
      workspaceSlug,
      projectId: issue.project_id,
      issueId: issue.id,
      nestingLevel: nestingLevel,
      isArchived: !!issue.archived_at,
    });

  // derived values
  const issue = issuesMap[issueId];
  const subIssuesCount = issue?.sub_issues_count ?? 0;
  const canEditIssueProperties = canEditProperties(issue?.project_id ?? undefined);
  const isDraggingAllowed = canDrag && canEditIssueProperties;

  const { isMobile } = usePlatformOS();
  const { columns, isPhone } = useListColumns();

  useEffect(() => {
    const element = issueRef.current;

    if (!element) return;

    return combine(
      draggable({
        element,
        canDrag: () => isDraggingAllowed,
        getInitialData: () => ({ id: issueId, type: "ISSUE", groupId }),
        onDragStart: () => {
          setIsCurrentBlockDragging(true);
        },
        onDrop: () => {
          setIsCurrentBlockDragging(false);
        },
      })
    );
  }, [isDraggingAllowed, issueId, groupId, setIsCurrentBlockDragging]);

  // A row restored as expanded after a refresh loads its sub-work items here, not in `IssueBlockRoot`, because this
  // component only mounts once the row is rendered. That way only rows on or near the screen send a request. The
  // cache is not trusted to be complete (assigning a sub-work item elsewhere can leave it holding just that one), so
  // each parent is fetched once per page load, and a row that mounts again does not ask again.
  useEffect(() => {
    if (!isExpanded || !workspaceSlug || !issue?.project_id || subIssuesCount === 0) return;
    if (requestedSubIssues.has(issue.id)) return;
    requestedSubIssues.add(issue.id);
    subIssuesStore
      .fetchSubIssues(workspaceSlug, issue.project_id, issue.id)
      .catch(() => requestedSubIssues.delete(issue.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!issue) return null;

  const projectIdentifier = getProjectIdentifierById(issue.project_id);
  const isIssueSelected = selectionHelpers.getIsEntitySelected(issue.id);
  const isIssueActive = selectionHelpers.getIsEntityActive(issue.id);
  const isSubIssue = nestingLevel !== 0;
  const canSelectIssues = canEditIssueProperties && !selectionHelpers.isSelectionDisabled;

  const handleToggleExpand = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (nestingLevel >= 3) {
      handleIssuePeekOverview(issue);
    } else {
      const nextState = !isExpanded;
      if (nextState && workspaceSlug && issue && issue.project_id) {
        requestedSubIssues.add(issue.id);
        subIssuesStore.fetchSubIssues(workspaceSlug.toString(), issue.project_id, issue.id);
      }
      persistIssueBlockExpandedState(getExpandedBlockKey(issue.id, groupId, nestingLevel), nextState);
      setExpanded(nextState);
    }
  };

  const counts = [
    {
      key: "sub_issue_count",
      count: subIssuesCount,
      label: subIssuesCount === 1 ? "subtask" : "subtasks",
      icon: SubWorkItemsOutline,
    },
    { key: "attachment_count", count: issue.attachment_count, label: "attachments", icon: AttachOutline },
    { key: "link", count: issue.link_count, label: "links", icon: LinkOutline },
  ].filter(({ key, count }) => !!count && displayProperties?.[key as keyof IIssueDisplayProperties]);

  const workItemLink = generateWorkItemLink({
    workspaceSlug,
    projectId: issue?.project_id,
    issueId,
    projectIdentifier,
    sequenceId: issue?.sequence_id,
    isEpic,
    isArchived: !!issue?.archived_at,
  });
  return (
    <ControlLink
      id={`issue-${issue.id}`}
      href={workItemLink}
      onClick={() => handleIssuePeekOverview(issue)}
      className="w-full cursor-pointer"
      disabled={!!issue?.tempId || issue?.is_draft}
    >
      <Row
        ref={issueRef}
        className={cn(
          "group/list-block relative flex min-h-9 items-center bg-layer-transparent text-body-xs-regular transition-colors hover:bg-layer-transparent-hover",
          {
            "bg-accent-primary/5": getIsIssuePeeked(issue.id) && peekIssue?.nestingLevel === nestingLevel,
            "bg-layer-transparent-hover": isIssueActive,
            "bg-accent-primary/5 hover:bg-accent-primary/10": isIssueSelected,
            "bg-layer-1": isCurrentBlockDragging,
            "py-2": isPhone,
          }
        )}
        onDragStart={() => {
          if (!isDraggingAllowed) {
            setToast({
              type: "warning",
              title: "Cannot move work item",
              message: !canEditIssueProperties
                ? "You are not allowed to move this work item"
                : "Drag and drop is disabled for the current grouping",
            });
          }
        }}
      >
        {/* select checkbox */}
        {projectId && canSelectIssues && !isEpic && (
          <Tooltip
            label="Only work items within the current project can be selected."
            layout="stacked"
            disabled={issue.project_id === projectId}
          >
            <div className="absolute left-0.5 grid w-4 flex-shrink-0 place-items-center">
              <MultipleSelectEntityAction
                className={cn(
                  "pointer-events-none opacity-0 transition-opacity group-hover/list-block:pointer-events-auto group-hover/list-block:opacity-100",
                  {
                    "pointer-events-auto opacity-100": isIssueSelected,
                  }
                )}
                groupId={groupId}
                id={issue.id}
                selectionHelpers={selectionHelpers}
                disabled={issue.project_id !== projectId}
              />
            </div>
          </Tooltip>
        )}
        {issue?.tempId !== undefined && (
          <div className="absolute top-0 left-0 z-[99999] h-full w-full animate-pulse bg-surface-1/20" />
        )}
        <div
          className={cn("flex min-w-0 flex-1 gap-1.5 pr-3", isPhone ? "items-start" : "items-center")}
          style={isSubIssue ? { paddingLeft: spacingLeft * 1.5 } : undefined}
        >
          {/* sub-issues chevron */}
          <div className={cn("grid size-4 flex-shrink-0 place-items-center", isPhone && "mt-1")}>
            {subIssuesCount > 0 && !isEpic && (
              <button
                type="button"
                aria-label={isExpanded ? "Hide subtasks" : "Show subtasks"}
                aria-expanded={isExpanded}
                className="grid size-4 place-items-center rounded-xs text-placeholder hover:text-tertiary"
                onClick={handleToggleExpand}
              >
                <ChevronRightOutline className={cn("size-3.5", { "rotate-90": isExpanded })} />
              </button>
            )}
          </div>
          {/* The circle in front of the name shows and changes the status */}
          <div role="presentation" className="shrink-0" data-task-status={issue.id} onClick={stopRowClick}>
            <StateSelect
              value={issue.state_id}
              onChange={(stateId) => void updateIssue?.(issue.project_id, issue.id, { state_id: stateId })}
              projectId={issue.project_id ?? undefined}
              disabled={!canEditIssueProperties || !!issue.tempId}
              variant="icon-md"
              tooltip
            />
          </div>
          <div className={cn("flex min-w-0 flex-1", isPhone ? "flex-col gap-1 pt-0.5" : "items-center gap-2")}>
            <div className={cn("flex min-w-0 gap-2", !isPhone && "items-center")}>
              {!isPhone && displayProperties && (displayProperties.key || displayProperties.issue_type) && (
                <div className="flex-shrink-0">
                  {issue.project_id && (
                    <IssueIdentifier
                      issueId={issueId}
                      projectId={issue.project_id}
                      size="xs"
                      variant="tertiary"
                      displayProperties={displayProperties}
                    />
                  )}
                </div>
              )}
              <Tooltip label={issue.name} layout="stacked" align="start" disabled={isCurrentBlockDragging || isMobile}>
                <p
                  className={cn(
                    "cursor-pointer text-body-sm-medium text-primary",
                    isPhone ? "line-clamp-2 break-words" : "truncate"
                  )}
                >
                  {issue.name}
                </p>
              </Tooltip>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-caption-md-medium text-tertiary empty:hidden">
              {counts.map(({ key, count, label, icon: CountIcon }) => (
                <span key={key} title={`${count} ${label}`} className="flex items-center gap-0.5">
                  <CountIcon className="size-3.5" />
                  {count}
                </span>
              ))}
              <TaskBadges projectId={issue.project_id} issueId={issue.id} />
              {displayProperties?.labels && <TaskTags labelIds={issue.label_ids ?? []} max={isPhone ? 2 : 3} />}
              {!isPhone && canEditIssueProperties && displayProperties?.labels && !issue.tempId && (
                <div
                  role="presentation"
                  onClick={stopRowClick}
                  className="opacity-0 transition-opacity group-hover/list-block:opacity-100 focus-within:opacity-100 has-[[data-popup-open]]:opacity-100"
                >
                  <LabelSelect
                    projectId={issue.project_id}
                    value={issue.label_ids ?? []}
                    onChange={(label_ids) => void updateIssue?.(issue.project_id, issue.id, { label_ids })}
                    variant="icon-md"
                    tooltip
                  />
                </div>
              )}
            </div>
            {isPhone && !issue.tempId && (
              <IssueProperties
                className="-ml-1 flex flex-wrap items-center gap-1 whitespace-nowrap"
                issue={issue}
                isReadOnly={!canEditIssueProperties}
                updateIssue={updateIssue}
                displayProperties={displayProperties}
                activeLayout="List"
                isEpic={isEpic}
                onlySet
              />
            )}
          </div>
        </div>
        {!issue.tempId && !isPhone && (
          <IssueProperties
            className=""
            issue={issue}
            isReadOnly={!canEditIssueProperties}
            updateIssue={updateIssue}
            displayProperties={displayProperties}
            activeLayout="List"
            isEpic={isEpic}
            columns={columns}
          />
        )}
        {!issue.tempId && <FieldCells issueId={issue.id} disabled={!canEditIssueProperties} />}
        <div
          role="presentation"
          className="flex w-8 shrink-0 justify-end"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {issue.tempId ? <Spinner className="h-4 w-4" /> : quickActions({ issue, parentRef: issueRef })}
        </div>
      </Row>
    </ControlLink>
  );
});
