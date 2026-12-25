/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { format, isSameDay } from "date-fns";
import { sortBy } from "lodash-es";
import useSWR from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { officeService } from "@/services/office.service";
import type { TMeeting, TMeetingRepeat } from "@/services/office.service";

const KEY = "PLIVIX_MEETINGS";

export const REPEATS: { id: TMeetingRepeat; name: string }[] = [
  { id: "", name: "Does not repeat" },
  { id: "day", name: "Every day" },
  { id: "weekday", name: "Every weekday" },
  { id: "week", name: "Every week" },
  { id: "month", name: "Every month" },
];

/** One time that a meeting takes place. A meeting that repeats has several. */
export type TOccurrence = {
  key: string;
  meeting: TMeeting;
  start: Date;
  end: Date;
  /** Comes after the next one. It has no notes of its own yet. */
  isLater: boolean;
};

const occurrencesOf = (meeting: TMeeting): TOccurrence[] => {
  const length = new Date(meeting.ends_at).getTime() - new Date(meeting.starts_at).getTime();
  return [meeting.starts_at, ...meeting.later].map((at, index) => {
    const start = new Date(at);
    return {
      key: `${meeting.id}-${at}`,
      meeting,
      start,
      end: new Date(start.getTime() + length),
      isLater: index > 0,
    };
  });
};

export const timesOf = ({ start, end }: Pick<TOccurrence, "start" | "end">) =>
  `${format(start, "p")} – ${format(end, isSameDay(start, end) ? "p" : "EEE p")}`;

/** The person's meetings between two moments, in order. Use it in a component wrapped in `observer`. */
export const useMeetings = (workspaceSlug: string, start: Date, end: Date) => {
  const { data: me } = useUser();
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE,
    workspaceSlug
  );
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE, workspaceSlug);
  const { data, error, mutate } = useSWR(
    isMember ? [KEY, workspaceSlug, start.toISOString(), end.toISOString()] : null,
    () => officeService.meetings(workspaceSlug, start, end),
    { refreshInterval: 60_000, keepPreviousData: true }
  );
  const occurrences =
    data &&
    sortBy(
      data.flatMap(occurrencesOf).filter((occurrence) => occurrence.start < end && occurrence.end > start),
      ({ start: at }) => at.getTime()
    );
  return {
    occurrences,
    error: error as unknown,
    refresh: () => mutate(),
    canChange: (meeting: TMeeting) => isAdmin || meeting.created_by === me?.id,
  };
};
