/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { uniq } from "lodash-es";
import { observer } from "mobx-react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { ChevronDownOutline, ChevronUpOutline } from "@makeplane/propel/icons";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";

const ROW_ID = /^issue-([0-9a-f-]{36})$/;

/** Goes to the task above or below the open one, in the order of the page behind its window */
export const TaskSteps = observer(function TaskSteps({
  workspaceSlug,
  issueId,
}: {
  workspaceSlug: string;
  issueId: string;
}) {
  const {
    issue: { getIssueById },
    setPeekIssue,
  } = useIssueDetail();
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    const rows = [...document.querySelectorAll('[id^="issue-"]')];
    setIds(uniq(rows.flatMap(({ id }) => ROW_ID.exec(id)?.[1] ?? [])));
  }, [issueId]);

  const index = ids.indexOf(issueId);
  if (index < 0 || ids.length < 2) return null;

  const renderStep = (label: string, StepIcon: typeof ChevronUpOutline, id: string | undefined) => {
    const projectId = id && getIssueById(id)?.project_id;
    return (
      <IconButton
        variant="ghost"
        size="sm"
        aria-label={label}
        disabled={!projectId}
        icon={<Icon icon={StepIcon} />}
        onClick={() => projectId && setPeekIssue({ workspaceSlug, projectId, issueId: id })}
      />
    );
  };

  return (
    <div className="mr-1 hidden shrink-0 items-center md:flex">
      {renderStep("Previous task", ChevronUpOutline, ids[index - 1])}
      {renderStep("Next task", ChevronDownOutline, ids[index + 1])}
    </div>
  );
});
