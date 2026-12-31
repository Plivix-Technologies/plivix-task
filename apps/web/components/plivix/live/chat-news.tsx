/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef } from "react";
import { observer } from "mobx-react";
import { useAppRouter } from "@/hooks/use-app-router";
import type { TChannel } from "@/services/chat.service";
import { plivixService } from "@/services/plivix.service";
import { chatUrl, countOf, useChannelName, useChannels } from "../chat/use-chat";
import { usePush } from "../push";
import { showMessage } from "./use-news";

/** Tells about a new message in a conversation, or one that mentions the person, while another page is open */
export const ChatNews = observer(function ChatNews({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { state } = usePush();
  const counts = useRef<Map<string, number>>(undefined);

  useEffect(() => {
    if (!channels) return;
    const before = counts.current;
    // Messages that come while nobody looks at the page wait until someone does
    if (before && document.hidden) return;
    counts.current = new Map(channels.map((channel) => [channel.id, countOf(channel)]));
    if (!before || state === "on") return;
    const url = ({ id }: TChannel) => chatUrl(workspaceSlug, id);
    const fresh = channels.filter(
      (channel) =>
        countOf(channel) > (before.get(channel.id) ?? 0) && !window.location.pathname.startsWith(url(channel))
    );
    if (!fresh.length) return;
    const tell = async () => {
      if (!(await plivixService.pushPreferences()).chat) return;
      for (const channel of fresh)
        showMessage({
          id: channel.id,
          title: channel.is_direct ? nameOf(channel) : `#${channel.name}`,
          body: channel.is_direct ? "Sent you a message" : "You were mentioned",
          onOpen: () => router.push(url(channel)),
        });
    };
    tell().catch(() => {});
    // Only a new look at the channels can bring a new message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channels]);

  return null;
});
