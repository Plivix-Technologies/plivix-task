/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { useState } from "react";
import { isToday } from "date-fns";
import { observer } from "mobx-react";
import { ClockOutline } from "@makeplane/propel/icons";
// plane imports
import { StateGroupIcon } from "@plane/blocks/icons";
import type { TStateGroups } from "@plane/types";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Row } from "@plane/blocks/layout";
import { cn, renderFormattedDate, renderFormattedTime, getFileURL } from "@plane/utils";
// hooks
import { useIsPhone } from "@/components/plivix/use-is-phone";
import { useWorkspaceNotifications } from "@/hooks/store/notifications";
import { useNotification } from "@/hooks/store/notifications/use-notification";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useWorkspace } from "@/hooks/store/use-workspace";
// local imports
import { NotificationContent } from "./content";
import { NotificationOption } from "./options";

/** The hour for today, else the day, as the list is already in groups of days */
const shortTime = (date: string) =>
  isToday(new Date(date)) ? renderFormattedTime(date, "12-hour") : renderFormattedDate(date, "MMM d");

type TNotificationItem = {
  workspaceSlug: string;
  notificationId: string;
};

export const NotificationItem = observer(function NotificationItem(props: TNotificationItem) {
  const { workspaceSlug, notificationId } = props;
  // hooks
  const { currentSelectedNotificationId, setCurrentSelectedNotificationId } = useWorkspaceNotifications();
  const { asJson: notification, markNotificationAsRead } = useNotification(notificationId);
  const { getIsIssuePeeked, setPeekIssue } = useIssueDetail();
  const { getWorkspaceBySlug } = useWorkspace();
  // states
  const [isSnoozeStateModalOpen, setIsSnoozeStateModalOpen] = useState(false);
  const [customSnoozeModal, setCustomSnoozeModal] = useState(false);

  // derived values
  const projectId = notification?.project || undefined;
  const issueId = notification?.data?.issue?.id || undefined;
  const isUnread = notification.read_at === null;
  const isLater = !!notification.snoozed_till && new Date(notification.snoozed_till) > new Date();
  const workspace = getWorkspaceBySlug(workspaceSlug);
  const isPhone = useIsPhone();

  const notificationField = notification?.data?.issue_activity.field || undefined;
  const notificationTriggeredBy = notification.triggered_by_details || undefined;

  const handleNotificationIssuePeekOverview = async () => {
    if (workspaceSlug && projectId && issueId && !isSnoozeStateModalOpen && !customSnoozeModal) {
      setPeekIssue(undefined);
      setCurrentSelectedNotificationId(notificationId);

      // make the notification as read
      if (notification.read_at === null) {
        try {
          await markNotificationAsRead(workspaceSlug);
        } catch (error) {
          console.error(error);
        }
      }

      if (notification?.is_inbox_issue === false) {
        if (!getIsIssuePeeked(issueId)) {
          setPeekIssue({ workspaceSlug, projectId, issueId });
        }
      }
    }
  };

  if (!workspaceSlug || !notificationId || !notification?.id || !notificationField || !workspace?.id || !projectId)
    return <></>;

  const options = (
    <NotificationOption
      workspaceSlug={workspaceSlug}
      notificationId={notification?.id}
      isSnoozeStateModalOpen={isSnoozeStateModalOpen}
      setIsSnoozeStateModalOpen={setIsSnoozeStateModalOpen}
      customSnoozeModal={customSnoozeModal}
      setCustomSnoozeModal={setCustomSnoozeModal}
    />
  );
  const row = (
    <Row
      className={cn(
        "group relative flex cursor-pointer items-center gap-3 border-b border-subtle py-2.5 hover:bg-layer-transparent-hover max-md:w-full max-md:shrink-0 max-md:snap-start max-md:py-3 lg:h-11 lg:py-0",
        currentSelectedNotificationId === notification?.id && "bg-layer-1/30"
      )}
      onClick={handleNotificationIssuePeekOverview}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full max-md:hidden", isUnread && "bg-accent-primary")} />
      {isPhone ? (
        <span className="flex w-5 shrink-0 self-start pt-0.5">
          <StateGroupIcon stateGroup={(notification.data?.issue?.state_group ?? "backlog") as TStateGroups} size="lg" />
        </span>
      ) : (
        <Avatar
          alt=""
          fallback={(notificationTriggeredBy?.display_name || notificationTriggeredBy?.first_name)?.[0]?.toUpperCase()}
          src={getFileURL(notificationTriggeredBy?.avatar_url ?? "")}
          size="md"
        />
      )}
      {/* One line where there is room, else the task above what happened to it */}
      <div className="min-w-0 flex-1 lg:flex lg:items-center lg:gap-4">
        <button
          type="button"
          className={cn(
            "block max-w-full truncate text-left text-body-xs-medium outline-none focus-visible:underline max-md:text-[16px] max-md:leading-6 lg:w-2/5 lg:shrink-0",
            isUnread ? "font-semibold text-primary" : "text-secondary"
          )}
        >
          <span className="font-normal mr-2 text-tertiary max-md:hidden">
            {notification?.data?.issue?.identifier}-{notification?.data?.issue?.sequence_id}
          </span>
          {notification?.data?.issue?.name}
        </button>
        <div className="truncate text-body-xs-regular text-secondary max-md:text-[15px] max-md:leading-6 max-md:text-tertiary lg:flex-1">
          <NotificationContent
            notification={notification}
            workspaceId={workspace.id}
            workspaceSlug={workspaceSlug}
            projectId={projectId}
            isUnread={isUnread}
          />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1 max-md:self-end lg:w-44 lg:flex-row lg:justify-end">
        <span
          className={cn(
            "flex items-center gap-1 text-caption-md-regular text-tertiary lg:group-focus-within:hidden lg:group-hover:hidden",
            isSnoozeStateModalOpen && "lg:hidden"
          )}
        >
          {isLater && notification.snoozed_till ? (
            <>
              <ClockOutline className="size-3.5" />
              {renderFormattedDate(notification.snoozed_till)},{" "}
              {renderFormattedTime(notification.snoozed_till, "12-hour")}
            </>
          ) : (
            notification.created_at && shortTime(notification.created_at)
          )}
        </span>
        {!isPhone && options}
      </div>
    </Row>
  );
  if (!isPhone) return row;
  // A swipe to the left shows what can be done with it
  return (
    <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
      {row}
      <div className="flex shrink-0 snap-end items-center border-b border-subtle bg-layer-1 px-4">{options}</div>
    </div>
  );
});
