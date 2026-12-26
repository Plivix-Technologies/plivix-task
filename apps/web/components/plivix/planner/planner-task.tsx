/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import type { TIssue } from "@plane/types";
import { cn } from "@plane/utils";
import { useProjectState } from "@/hooks/store/use-project-state";

type Props = { task: TIssue; isDone: boolean; /** On one line */ isShort?: boolean; onOpen: () => void };

export const PlannerTask = observer(function PlannerTask({ task, isDone, isShort, onOpen }: Props) {
  const { getStateById } = useProjectState();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-1.5 rounded-md border border-l-[3px] border-subtle bg-surface-1 px-2 py-1.5 text-left text-caption-md-medium text-primary outline-none hover:border-strong focus-visible:ring-2 focus-visible:ring-accent-strong",
        isDone && "text-tertiary line-through"
      )}
      style={{ borderLeftColor: getStateById(task.state_id)?.color }}
    >
      <span className={isShort ? "truncate" : "line-clamp-3"}>{task.name}</span>
    </button>
  );
});
