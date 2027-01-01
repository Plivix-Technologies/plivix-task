/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { differenceInCalendarDays, format } from "date-fns";
import { groupBy } from "lodash-es";
import { observer } from "mobx-react";
// plane imports
import { ENotificationLoader, ENotificationQueryParamType } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
// components
import { NotificationItem } from "@/components/workspace-notifications/sidebar/notification-card/item";
// hooks
import { useWorkspaceNotifications } from "@/hooks/store/notifications";

const periodOf = (date: string | undefined) => {
  const day = new Date(date ?? Date.now());
  const days = differenceInCalendarDays(new Date(), day);
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? "Last 7 days" : format(day, "MMMM yyyy");
};

type TNotificationCardListRoot = {
  workspaceSlug: string;
  workspaceId: string;
};

export const NotificationCardListRoot = observer(function NotificationCardListRoot(props: TNotificationCardListRoot) {
  const { workspaceSlug, workspaceId } = props;
  // hooks
  const { loader, paginationInfo, getNotifications, notifications, notificationIdsByWorkspaceId } =
    useWorkspaceNotifications();
  const notificationIds = notificationIdsByWorkspaceId(workspaceId);
  const { t } = useTranslation();

  const getNextNotifications = async () => {
    try {
      await getNotifications(workspaceSlug, ENotificationLoader.PAGINATION_LOADER, ENotificationQueryParamType.NEXT);
    } catch (error) {
      console.error(error);
    }
  };

  if (!workspaceSlug || !workspaceId || !notificationIds) return <></>;
  return (
    <>
      {Object.entries(groupBy(notificationIds, (id) => periodOf(notifications[id]?.created_at))).map(
        ([period, ids]) => (
          <section key={period} aria-label={period}>
            <h3 className="max-md:font-normal! px-5 pt-5 pb-1.5 text-body-xs-semibold text-secondary max-md:px-4 max-md:pt-4 max-md:text-[15px]">
              {period}
            </h3>
            {ids.map((id) => (
              <NotificationItem key={id} workspaceSlug={workspaceSlug} notificationId={id} />
            ))}
          </section>
        )
      )}

      {/* fetch next page notifications */}
      {paginationInfo && paginationInfo?.next_page_results && (
        <>
          {loader === ENotificationLoader.PAGINATION_LOADER ? (
            <div className="flex items-center justify-center py-4 text-body-xs-medium">
              <div className="text-accent-secondary">{t("loading")}...</div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-4 text-body-xs-medium">
              <button
                type="button"
                className="cursor-pointer text-accent-secondary transition-colors hover:text-accent-primary"
                onClick={() => {
                  void getNextNotifications();
                }}
              >
                {t("load_more")}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
});
