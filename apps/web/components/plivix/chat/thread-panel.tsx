/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { chatService } from "@/services/chat.service";
import { Composer } from "./composer";
import { MessageItem } from "./message-item";
import type { TMessageActions } from "./message-item";
import { MessageList } from "./message-list";
import { Panel } from "./panel";
import { useMessages, useThreads } from "./use-chat";

type Props = {
  workspaceSlug: string;
  channelId: string;
  /** Such as "#design" */
  channelTitle: string;
  parentId: string;
  userId?: string;
  canWrite: boolean;
  canDeleteAll: boolean;
  onClose: () => void;
  /** The number of replies in the channel changed, or its first message */
  onChanged: () => void;
  actions: TMessageActions;
};

/** A message and its replies, next to the channel */
export const ThreadPanel = observer(function ThreadPanel(props: Props) {
  const { workspaceSlug, channelId, channelTitle, parentId, userId, canWrite, canDeleteAll } = props;
  const { onClose, onChanged, actions } = props;
  const chat = useMessages(workspaceSlug, channelId, parentId);
  const { refresh: refreshThreads } = useThreads(workspaceSlug);
  const [isShared, setIsShared] = useState(false);
  const { parent } = chat;
  const newest = chat.messages.at(-1)?.id;

  // Replies that the person looks at are read
  useEffect(() => {
    if (!newest) return;
    const read = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await chatService.readThread(workspaceSlug, { id: parentId, channel_id: channelId });
        await refreshThreads();
      } catch {
        // The next reply or visit tries again
      }
    };
    void read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [workspaceSlug, channelId, parentId, newest, refreshThreads]);

  return (
    <Panel title="Thread" note={channelTitle} onClose={onClose}>
      <MessageList
        workspaceSlug={workspaceSlug}
        chat={chat}
        isFromTop
        intro={
          parent && (
            <div className="border-b border-subtle pb-3">
              <MessageItem
                workspaceSlug={workspaceSlug}
                message={parent}
                canWrite={canWrite}
                canDeleteAll={canDeleteAll}
                onChange={(message) => {
                  void chat.replace(message);
                  onChanged();
                }}
                onDeleted={() => {
                  onChanged();
                  onClose();
                }}
                {...actions}
              />
            </div>
          )
        }
        userId={userId}
        canWrite={canWrite}
        canDeleteAll={canDeleteAll}
        actions={{ ...actions, onMarkUnread: undefined }}
      />
      {canWrite && parent && !parent.is_deleted && (
        <div className="shrink-0 px-4 pb-4">
          <Composer
            id={`reply-${parentId}`}
            workspaceSlug={workspaceSlug}
            channelId={channelId}
            placeholder="Reply"
            hasFocus
            onSubmit={async (html, fileIds) => {
              await chatService.createMessage(workspaceSlug, channelId, {
                html,
                file_ids: fileIds,
                parent_id: parentId,
                is_shared: isShared,
              });
              setIsShared(false);
              await chat.refresh();
              onChanged();
            }}
          >
            <label className="flex cursor-pointer items-center gap-1.5 text-caption-md-regular text-secondary">
              <input
                type="checkbox"
                className="shrink-0 accent-[var(--brand-default)]"
                checked={isShared}
                onChange={() => setIsShared(!isShared)}
              />
              <span className="truncate">Also send to {channelTitle}</span>
            </label>
          </Composer>
        </div>
      )}
    </Panel>
  );
});
