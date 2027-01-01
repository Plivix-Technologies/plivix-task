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
import { canTell, showMessage } from "./use-news";

/** Tells about a new message in a conversation or a channel while another page is open */
export const ChatNews = observer(function ChatNews({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { state } = usePush();
  const counts = useRef<Map<string, { all: number; mentions: number }>>(undefined);

  useEffect(() => {
    if (!channels) return;
    const before = counts.current;
    // Where the computer can't tell about them, messages wait until someone looks at the page
    if (before && !canTell()) return;
    counts.current = new Map(
      channels.map((channel) => [channel.id, { all: countOf(channel), mentions: channel.unread_mentions }])
    );
    if (!before || state === "on") return;
    const url = ({ id }: TChannel) => chatUrl(workspaceSlug, id);
    const hasNew = (channel: TChannel) => countOf(channel) > (before.get(channel.id)?.all ?? 0);
    const isMentioned = ({ id, unread_mentions }: TChannel) => unread_mentions > (before.get(id)?.mentions ?? 0);
    const isOpen = (channel: TChannel) => !document.hidden && window.location.pathname.startsWith(url(channel));
    const fresh = channels.filter((channel) => hasNew(channel) && !isOpen(channel));
    if (!fresh.length) return;
    const tell = async () => {
      const wants = await plivixService.pushPreferences();
      for (const channel of fresh) {
        const isForMe = channel.is_direct || isMentioned(channel);
        if (!(isForMe ? wants.chat : wants.channels)) continue;
        showMessage({
          id: channel.id,
          title: channel.is_direct ? nameOf(channel) : `#${channel.name}`,
          body: channel.is_direct ? "Sent you a message" : isForMe ? "You were mentioned" : "New message",
          url: url(channel),
          onOpen: () => router.push(url(channel)),
        });
      }
    };
    tell().catch(() => {});
    // Only a new look at the channels can bring a new message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channels]);

  return null;
});
