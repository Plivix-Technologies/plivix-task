/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useLocation, useNavigate, useParams } from "react-router";
import { CHAT_LISTS } from "../chat/chat-lists";

export type TPhoneSheet = "apps" | "create" | "profile";

/** What lies over the page is a step in the history of the browser, so Back closes it. */
export const usePhoneSheet = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const open = (location.state as { phoneSheet?: TPhoneSheet } | null)?.phoneSheet;
  return {
    sheet: open,
    openSheet: (phoneSheet: TPhoneSheet) => void navigate(location, { state: { phoneSheet }, replace: !!open }),
    closeSheet: () => {
      if (open) void navigate(-1);
    },
    /** A page that is opened from a sheet takes its place */
    goTo: (href: string) => void navigate(href, { replace: !!open }),
  };
};

/** The pages that the bar at the bottom opens. It floats over them. All other pages have a way back. */
export const usePhoneMainPage = (): "home" | "inbox" | "my-work" | "spaces" | undefined => {
  const { workspaceSlug } = useParams();
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/$/, "");
  const base = `/${workspaceSlug}`;
  if (!workspaceSlug) return undefined;
  if (path === base) return "home";
  if (path === `${base}/notifications`) return "inbox";
  if (path === `${base}/spaces`) return "spaces";
  return path === `${base}/my-work` && !new URLSearchParams(search).has("show") ? "my-work" : undefined;
};

/** Only the page and the keyboard show in a conversation, as in any chat app. */
export const useIsInConversation = () => {
  const { channelId } = useParams();
  return !!channelId && !CHAT_LISTS.includes(channelId);
};
