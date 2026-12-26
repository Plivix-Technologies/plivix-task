/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { Avatar } from "@makeplane/propel/components/avatar";
import { calculateTimeAgo, cn, getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import type { TMessage } from "@/services/chat.service";
import { ChannelIcon } from "./channel-icon";
import { MessageBody } from "./message-body";
import { messageUrl, useChannelName, useChannels } from "./use-chat";

type Props = {
  workspaceSlug: string;
  message: TMessage;
  /** The channel is known where all messages are from the same one */
  hasChannel?: boolean;
  isUnread?: boolean;
  /** Buttons at the right */
  actions?: ReactNode;
  children?: ReactNode;
};

/** A message outside its channel. A click opens it there. */
export const FoundMessage = observer(function FoundMessage(props: Props) {
  const { workspaceSlug, message, hasChannel = true, isUnread, actions, children } = props;
  const { getUserDetails } = useMember();
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const channel = channels?.find(({ id }) => id === message.channel_id);
  const author = getUserDetails(message.created_by ?? "");
  const name = author?.display_name ?? "Someone who left";

  return (
    <article className="relative rounded-xl border border-subtle bg-surface-1 px-4 py-3 hover:border-strong hover:bg-layer-transparent-hover">
      {hasChannel && channel && (
        <p className="mb-2 flex items-center gap-1.5 text-caption-md-medium text-tertiary">
          <ChannelIcon channel={channel} className="size-3.5" />
          <span className="truncate">{nameOf(channel)}</span>
          {isUnread && <span className="ml-auto size-2 shrink-0 rounded-full bg-danger-primary" aria-label="Unread" />}
        </p>
      )}
      <div className="flex gap-3">
        <Avatar
          size="lg"
          alt=""
          fallback={name[0]?.toUpperCase()}
          src={author ? getFileURL(author.avatar_url ?? "") : undefined}
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <Link
              href={messageUrl(workspaceSlug, message)}
              className={cn(
                "truncate text-body-sm-semibold text-primary outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-accent-strong"
              )}
            >
              {name}
            </Link>
            <time dateTime={message.created_at} className="shrink-0 text-caption-md-regular text-tertiary">
              {calculateTimeAgo(message.created_at)}
            </time>
          </p>
          {/* A long message is cut, and its link opens the whole of it */}
          <div className="max-h-48 overflow-hidden">
            {message.is_deleted ? (
              <p className="text-body-xs-regular text-tertiary italic">This message was deleted.</p>
            ) : (
              <MessageBody workspaceSlug={workspaceSlug} message={message} />
            )}
          </div>
          {children}
        </div>
        {actions && <div className="relative z-[1] shrink-0">{actions}</div>}
      </div>
    </article>
  );
});
