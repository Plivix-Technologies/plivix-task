/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Fragment } from "react";
import type { ReactNode } from "react";
import { differenceInMinutes, isSameDay, isToday, isYesterday } from "date-fns";
import { observer } from "mobx-react";
import { Loader } from "@plane/blocks/skeleton";
import { cn, renderFormattedDate } from "@plane/utils";
import type { TMessage } from "@/services/chat.service";
import { MessageItem } from "./message-item";
import type { TMessageActions } from "./message-item";
import type { useMessages } from "./use-chat";

const dayOf = (date: string) =>
  isToday(date) ? "Today" : isYesterday(date) ? "Yesterday" : (renderFormattedDate(date) ?? "");

function Line({ label, isNew }: { label: string; isNew?: boolean }) {
  return (
    <div
      role="separator"
      aria-label={label}
      className={cn(
        "mx-4 mt-4 flex items-center text-caption-md-medium md:mx-5",
        isNew ? "text-danger-primary" : "text-tertiary"
      )}
    >
      <span className={cn("h-px flex-1", isNew ? "bg-danger-primary" : "bg-layer-3")} />
      <span className={cn("px-3", !isNew && "rounded-full border border-subtle py-0.5")}>{label}</span>
      <span className={cn("h-px flex-1", isNew ? "bg-danger-primary" : "bg-layer-3")} />
    </div>
  );
}

type Props = {
  workspaceSlug: string;
  chat: ReturnType<typeof useMessages>;
  /** What stands above the first message */
  intro: ReactNode;
  /** Few messages stand at the top instead of next to the text field */
  isFromTop?: boolean;
  /** Messages from others after this moment are new */
  readUntil?: string | null;
  userId?: string;
  canWrite: boolean;
  canDeleteAll: boolean;
  onReply?: (message: TMessage) => void;
  actions: TMessageActions;
};

/** The messages with the newest at the bottom. It stays there when new ones come in, unless the person scrolled up. */
export const MessageList = observer(function MessageList(props: Props) {
  const { workspaceSlug, chat, intro, isFromTop, readUntil, userId, canWrite, canDeleteAll, onReply, actions } = props;
  const { messages, isLoading, error, hasOlder, isLoadingOlder, showOlder, refresh, replace } = chat;
  const firstNew = readUntil
    ? messages.find((message) => message.created_by !== userId && new Date(message.created_at) > new Date(readUntil))
    : undefined;

  return (
    <div className="vertical-scrollbar scrollbar-md flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain">
      <div className={cn("pb-4", isFromTop && "min-h-full")}>
        {isLoading && (
          <Loader className="flex flex-col gap-4 p-5">
            <Loader.Item height="40px" width="60%" />
            <Loader.Item height="40px" width="45%" />
            <Loader.Item height="40px" width="70%" />
          </Loader>
        )}
        {!!error && !messages.length && (
          <p role="alert" className="p-5 text-body-xs-regular text-secondary">
            The messages could not be loaded.{" "}
            <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
              Try again
            </button>
          </p>
        )}
        {!isLoading && !error && !hasOlder && intro}
        {hasOlder && (
          <div className="flex justify-center pt-4">
            <button
              type="button"
              disabled={isLoadingOlder}
              onClick={showOlder}
              className="rounded-md px-3 py-1.5 text-body-xs-medium text-accent-primary hover:bg-layer-transparent-hover"
            >
              {isLoadingOlder ? "Loading…" : "Show older messages"}
            </button>
          </div>
        )}
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const isNewDay = !previous || !isSameDay(previous.created_at, message.created_at);
          const isFirstNew = message.id === firstNew?.id;
          return (
            <Fragment key={message.id}>
              {isNewDay && <Line label={dayOf(message.created_at)} />}
              {isFirstNew && <Line label="New" isNew />}
              <MessageItem
                workspaceSlug={workspaceSlug}
                message={message}
                isFollowUp={
                  !isNewDay &&
                  !isFirstNew &&
                  !message.is_shared &&
                  previous.created_by === message.created_by &&
                  differenceInMinutes(message.created_at, previous.created_at) < 5
                }
                canWrite={canWrite}
                canDeleteAll={canDeleteAll}
                onChange={(changed) => void replace(changed)}
                onDeleted={() => void refresh()}
                onReply={onReply && (() => onReply(message))}
                {...actions}
              />
            </Fragment>
          );
        })}
      </div>
    </div>
  );
});
