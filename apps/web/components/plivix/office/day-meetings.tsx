/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { format, isSameDay } from "date-fns";
import Link from "next/link";
import { VideoOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import type { TOccurrence } from "./use-meetings";

export const isOnDay = ({ start }: TOccurrence, day: Date) => isSameDay(start, day);

type Props = { workspaceSlug: string; occurrences: TOccurrence[] | undefined; day: Date; className?: string };

/** The meetings of one day, between the tasks of a calendar */
export const DayMeetings = ({ workspaceSlug, occurrences, day, className }: Props) => (
  <>
    {occurrences
      ?.filter((occurrence) => isOnDay(occurrence, day))
      .map(({ key, meeting, start }) => (
        <Link
          key={key}
          href={`/${workspaceSlug}/office/meetings/?meeting=${meeting.id}`}
          className={cn(
            "flex items-center gap-1.5 rounded-md bg-accent-subtle px-2 py-1.5 text-caption-md-medium text-accent-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent-strong",
            className
          )}
        >
          <VideoOutline className="size-3.5 shrink-0" />
          <span className="shrink-0 tabular-nums">{format(start, "p")}</span>
          <span className="truncate">{meeting.title}</span>
        </Link>
      ))}
  </>
);
