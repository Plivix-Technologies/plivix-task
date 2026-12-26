/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useCallback } from "react";
import { uniqBy } from "lodash-es";
import useSWR from "swr";
import useSWRInfinite from "swr/infinite";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import { getValueFromLocalStorage, setValueIntoLocalStorage } from "@/hooks/use-local-storage";
import { chatService } from "@/services/chat.service";
import type { TChannel, TMessage, TMessagePage, TThread } from "@/services/chat.service";

const CHANNELS_EVERY = 15_000;
const MESSAGES_EVERY = 4_000;
const THREADS_EVERY = 30_000;

export const chatUrl = (workspaceSlug: string, channelId: string, thread?: string) =>
  `/${workspaceSlug}/chat/${channelId}/${thread ? `?thread=${thread}` : ""}`;

const lastChannelKey = (workspaceSlug: string) => `plivix_last_channel_${workspaceSlug}`;
/** Chat opens where the person was */
export const keepLastChannel = (workspaceSlug: string, channelId: string) =>
  void setValueIntoLocalStorage(lastChannelKey(workspaceSlug), channelId);
export const lastChannel = (workspaceSlug: string): string | null =>
  getValueFromLocalStorage(lastChannelKey(workspaceSlug), null);

/** All channels and conversations that the person can open, checked again and again for new messages */
export const useChannels = (workspaceSlug: string | undefined) => {
  const { data, error, mutate } = useSWR<TChannel[]>(
    workspaceSlug ? `PLIVIX_CHANNELS_${workspaceSlug}` : null,
    () => chatService.channels(workspaceSlug ?? ""),
    { refreshInterval: CHANNELS_EVERY }
  );
  const markRead = useCallback(
    async (channel: TChannel, readAt: string) => {
      try {
        await chatService.markRead(workspaceSlug ?? "", channel.id, readAt);
        await mutate();
      } catch {
        // The next message or visit tries again
      }
    },
    [workspaceSlug, mutate]
  );
  return { channels: data, error: error as unknown, mutate, markRead };
};

/** The threads that the person takes part in, and that others replied to */
export const useThreads = (workspaceSlug: string) => {
  const { data, error, mutate } = useSWR<TThread[]>(
    workspaceSlug ? `PLIVIX_THREADS_${workspaceSlug}` : null,
    () => chatService.threads(workspaceSlug),
    { refreshInterval: THREADS_EVERY }
  );
  return { threads: data, error: error as unknown, refresh: mutate };
};

/** The messages that the person keeps for later */
export const useSaved = (workspaceSlug: string) => {
  const { data, error, mutate } = useSWR<TMessage[]>(`PLIVIX_SAVED_${workspaceSlug}`, () =>
    chatService.saved(workspaceSlug)
  );
  return { messages: data, error: error as unknown, refresh: mutate };
};

/** The text of a message without its format */
export const textOf = (html: string) =>
  (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();

/** What asks for attention: conversations and mentions. Other messages in a channel only make its name bold. */
export const countOf = (channel: TChannel) =>
  channel.is_muted || !channel.is_member ? 0 : channel.is_direct ? channel.unread : channel.unread_mentions;

export const useChatCount = (workspaceSlug: string | undefined) =>
  (useChannels(workspaceSlug).channels ?? []).reduce((total, channel) => total + countOf(channel), 0);

/** The name of a channel, or of the other people in a conversation. Use it in a component wrapped in `observer`. */
export const useChannelName = () => {
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  return (channel: TChannel) => {
    if (!channel.is_direct) return channel.name;
    const others = channel.member_ids.filter((id) => id !== me?.id);
    if (!others.length) return `${me?.display_name ?? "Me"} (you)`;
    return others.map((id) => getUserDetails(id)?.display_name ?? "Someone who left").join(", ");
  };
};

/** Where a message shows: in its channel, next to its replies */
export const messageUrl = (workspaceSlug: string, message: Pick<TMessage, "id" | "channel_id" | "parent_id">) =>
  chatUrl(workspaceSlug, message.channel_id, message.parent_id ?? message.id);

/** The messages of a channel or a thread, oldest first */
export const useMessages = (workspaceSlug: string, channelId: string, thread?: string) => {
  const { data, error, size, setSize, mutate, isValidating } = useSWRInfinite<TMessagePage>(
    (index: number, previous: TMessagePage | null) => {
      if (index && !previous?.before) return null;
      return ["PLIVIX_MESSAGES", workspaceSlug, channelId, thread ?? "", previous?.before ?? ""];
    },
    ([, slug, id, parentId, before]: string[]) =>
      chatService.messages(slug, id, { thread: parentId || undefined, before: before || undefined }),
    { refreshInterval: MESSAGES_EVERY, revalidateFirstPage: true, keepPreviousData: false }
  );
  const newestFirst = uniqBy(
    (data ?? []).flatMap((page) => page.messages),
    "id"
  );
  const messages = newestFirst.map((_, index) => newestFirst[newestFirst.length - 1 - index]);
  /** Puts a message that the server just gave back in its place, without waiting for the next check */
  const replace = (message: TMessage) =>
    mutate(
      (pages) =>
        pages?.map((page) => ({
          ...page,
          parent: page.parent?.id === message.id ? message : page.parent,
          messages: page.messages.map((row) => (row.id === message.id ? message : row)),
        })),
      { revalidate: false }
    );
  return {
    messages,
    parent: data?.[0]?.parent ?? null,
    isLoading: !data && !error,
    error: error as unknown,
    hasOlder: !!data?.at(-1)?.before,
    isLoadingOlder: isValidating && size > (data?.length ?? 0),
    showOlder: () => void setSize(size + 1),
    refresh: () => mutate(),
    replace,
  };
};
