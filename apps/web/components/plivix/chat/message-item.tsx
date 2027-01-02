/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import {
  AddWorkItemOutline,
  DeleteOutline,
  EditOutline,
  LinkOutline,
  MoreHorizontalOutline,
  InboxOutline,
  PinOutline,
  ReplyOutline,
  UnpinOutline,
} from "@makeplane/propel/icons";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { stringToEmoji } from "@plane/blocks/emoji-icon-picker";
import { EmojiReactionButton, EmojiReactionGroup, EmojiReactionPicker } from "@plane/blocks/emoji-reaction";
import { setToast } from "@plane/blocks/toast";
import { BookmarkGlyph, ForwardGlyph } from "@plivix/icons/glyphs";
import { calculateTimeAgo, cn, copyUrlToClipboard, getFileURL, renderFormattedTime } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import { chatService } from "@/services/chat.service";
import type { TMessage } from "@/services/chat.service";
import { showFailure } from "../form-dialog";
import { throwEmoji } from "../motion/chat-motion";
import { useArrival } from "../motion/use-arrival";
import { Composer } from "./composer";
import { MessageBody } from "./message-body";
import { messageUrl } from "./use-chat";

/** Thumbs up, heart and check, one click away */
const QUICK = ["👍", "❤️", "✅"];

const emojiToId = (emoji: string) => Array.from(emoji, (char) => char.codePointAt(0)).join("-");

/** What opens a window of the page */
export type TMessageActions = {
  onCreateTask?: (message: TMessage) => void;
  onForward?: (message: TMessage) => void;
  onMarkUnread?: (message: TMessage) => void;
};

type Props = {
  workspaceSlug: string;
  message: TMessage;
  /** The message before it is from the same person, a moment ago */
  isFollowUp?: boolean;
  canWrite: boolean;
  /** Admins remove any message from a channel */
  canDeleteAll: boolean;
  onChange: (message: TMessage) => void;
  onDeleted: () => void;
  /** Opens the replies. A message in a thread has none of its own. */
  onReply?: () => void;
} & TMessageActions;

export const MessageItem = observer(function MessageItem(props: Props) {
  const { workspaceSlug, message, isFollowUp, canWrite, canDeleteAll, onChange, onDeleted, onReply } = props;
  const { onCreateTask, onForward, onMarkUnread } = props;
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  const [isPicking, setIsPicking] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const author = getUserDetails(message.created_by ?? "");
  const name = author?.display_name ?? "Someone who left";
  const isMine = message.created_by === me?.id;
  const arrivingRef = useArrival<HTMLElement>(message.id, message.created_at);
  const time = renderFormattedTime(message.created_at, "12-hour");

  const nameOf = (id: string | null) => getUserDetails(id ?? "")?.display_name ?? "Someone who left";

  const change = async (request: Promise<TMessage>) => {
    try {
      onChange(await request);
    } catch (error) {
      showFailure(error);
    }
  };
  const react = (emoji: string) => {
    const hasIt = message.reactions.some(
      (reaction) => reaction.emoji === emoji && reaction.user_ids.includes(me?.id ?? "")
    );
    if (!hasIt) throwEmoji(stringToEmoji(emoji));
    void change(chatService.react(workspaceSlug, message, emoji));
  };

  return (
    <article
      ref={arrivingRef}
      aria-label={`${name}, ${time}`}
      // A tap gives it focus, which shows its buttons on a phone
      tabIndex={-1}
      className={cn(
        "group/message relative flex gap-3 px-4 py-0.5 outline-none hover:bg-layer-transparent-hover md:px-5",
        !isFollowUp && "mt-3",
        message.pinned_at && "bg-warning-subtle/50 dark:bg-layer-1"
      )}
    >
      <ConfirmDialog
        isOpen={isDeleting}
        handleClose={() => setIsDeleting(false)}
        handleSubmit={async () => {
          try {
            await chatService.deleteMessage(workspaceSlug, message);
            onDeleted();
          } catch (error) {
            showFailure(error);
          }
          setIsDeleting(false);
        }}
        isSubmitting={false}
        primaryButtonText={{ default: "Delete message" }}
        title="Delete message"
        content="The message will be deleted for everyone."
      />
      <div className="w-8 shrink-0">
        {isFollowUp ? (
          <span className="hidden pt-1 text-center text-[10px] text-tertiary group-hover/message:block">
            {time.replace(/ ?[AP]M/i, "")}
          </span>
        ) : (
          <Avatar
            size="lg"
            alt=""
            fallback={name[0]?.toUpperCase()}
            src={author ? getFileURL(author.avatar_url ?? "") : undefined}
          />
        )}
      </div>
      <div className="min-w-0 flex-1">
        {!isFollowUp && (
          <p className="flex items-baseline gap-2">
            <span className="truncate text-body-sm-semibold text-primary">{name}</span>
            <time dateTime={message.created_at} className="shrink-0 text-caption-md-regular text-tertiary">
              {time}
            </time>
          </p>
        )}
        {(message.pinned_at || message.is_saved) && (
          <p className="flex items-center gap-1 text-caption-md-regular text-tertiary">
            {message.pinned_at ? <PinOutline className="size-3" /> : <BookmarkGlyph className="size-3" />}
            {[message.pinned_at && `Pinned by ${nameOf(message.pinned_by)}`, message.is_saved && "Saved"]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {message.is_shared && onReply && (
          <button
            type="button"
            onClick={onReply}
            className="block max-w-full truncate text-left text-caption-md-regular text-tertiary hover:underline"
          >
            Replied to: <span className="text-accent-primary">{message.thread_text || "a message"}</span>
          </button>
        )}
        {message.is_deleted && <p className="text-body-xs-regular text-tertiary italic">This message was deleted.</p>}
        {isEditing && (
          <div className="py-1">
            <Composer
              id={`edit-${message.id}`}
              workspaceSlug={workspaceSlug}
              channelId={message.channel_id}
              placeholder="Edit your message"
              initialValue={message.html}
              submitLabel="Save"
              hasFocus
              onSubmit={async (html) => {
                onChange(await chatService.updateMessage(workspaceSlug, message, html));
                setIsEditing(false);
              }}
            />
            <button
              type="button"
              className="mt-1 text-caption-md-medium text-secondary"
              onClick={() => setIsEditing(false)}
            >
              Cancel
            </button>
          </div>
        )}
        {!message.is_deleted && !isEditing && <MessageBody workspaceSlug={workspaceSlug} message={message} />}
        {message.edited_at && !message.is_deleted && !isEditing && (
          <span className="text-caption-md-regular text-tertiary">(edited)</span>
        )}
        {message.reactions.length > 0 && (
          <div className="py-1">
            <EmojiReactionGroup
              disabled={!canWrite}
              reactions={message.reactions.map(({ emoji, user_ids }) => ({
                emoji: stringToEmoji(emoji),
                count: user_ids.length,
                reacted: !!me && user_ids.includes(me.id),
                users: user_ids.map(nameOf),
              }))}
              onReactionClick={(emoji) => react(emojiToId(emoji))}
              showAddButton={false}
            />
          </div>
        )}
        {onReply && message.reply_count > 0 && (
          <button
            type="button"
            onClick={onReply}
            className="my-0.5 flex items-center gap-2 rounded-sm text-body-xs-medium text-accent-primary hover:underline"
          >
            <span className="flex -space-x-1">
              {message.replier_ids.map((id) => (
                <Avatar
                  key={id}
                  size="xs"
                  alt=""
                  fallback={nameOf(id)[0]?.toUpperCase()}
                  src={getFileURL(getUserDetails(id)?.avatar_url ?? "")}
                />
              ))}
            </span>
            {message.reply_count} {message.reply_count === 1 ? "reply" : "replies"}
            <span className="text-caption-md-regular text-tertiary">
              {message.last_reply_at && `Last reply ${calculateTimeAgo(message.last_reply_at)}`}
            </span>
          </button>
        )}
      </div>
      {!message.is_deleted && !isEditing && (
        <div className="invisible absolute -top-3 right-4 z-[1] flex items-center rounded-md border border-subtle bg-surface-1 p-0.5 shadow-raised-100 group-focus-within/message:visible group-hover/message:visible has-[[aria-expanded=true]]:visible">
          {canWrite &&
            QUICK.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={`React with ${emoji}`}
                onClick={() => react(emojiToId(emoji))}
                className="grid size-7 place-items-center rounded-md text-[15px] hover:bg-layer-transparent-hover max-md:hidden"
              >
                {emoji}
              </button>
            ))}
          {canWrite && (
            <EmojiReactionPicker
              isOpen={isPicking}
              handleToggle={setIsPicking}
              onChange={(emoji) => react(emoji)}
              render={<EmojiReactionButton />}
              placement="bottom-end"
            />
          )}
          {onReply && (
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={ReplyOutline} />}
              aria-label="Reply"
              onClick={onReply}
            />
          )}
          {onForward && (
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={ForwardGlyph} />}
              aria-label="Forward"
              onClick={() => onForward(message)}
            />
          )}
          <IconButton
            variant="ghost"
            size="sm"
            icon={<Icon icon={BookmarkGlyph} />}
            aria-label={message.is_saved ? "Remove from saved" : "Save for later"}
            aria-pressed={message.is_saved}
            onClick={() => void change(chatService.save(workspaceSlug, message))}
          />
          {onCreateTask && (
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={AddWorkItemOutline} />}
              aria-label="Create a task from this message"
              onClick={() => onCreateTask(message)}
            />
          )}
          <Menu>
            <MenuTrigger
              render={
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={MoreHorizontalOutline} />}
                  aria-label="More options"
                />
              }
            />
            <MenuContent side="bottom" align="end">
              {isMine && canWrite && (
                <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={() => setIsEditing(true)} />
              )}
              {canWrite && (
                <MenuItem
                  icon={<Icon icon={message.pinned_at ? UnpinOutline : PinOutline} />}
                  label={message.pinned_at ? "Unpin" : "Pin to the channel"}
                  onClick={() => void change(chatService.pin(workspaceSlug, message))}
                />
              )}
              {onMarkUnread && (
                <MenuItem
                  icon={<Icon icon={InboxOutline} />}
                  label="Mark as unread"
                  onClick={() => onMarkUnread(message)}
                />
              )}
              <MenuItem
                icon={<Icon icon={LinkOutline} />}
                label="Copy link"
                onClick={() => {
                  void copyUrlToClipboard(messageUrl(workspaceSlug, message)).then(() =>
                    setToast({ type: "success", title: "Link copied" })
                  );
                }}
              />
              {(isMine || canDeleteAll) && (
                <>
                  <MenuSeparator />
                  <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={() => setIsDeleting(true)} />
                </>
              )}
            </MenuContent>
          </Menu>
        </div>
      )}
    </article>
  );
});
