/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import Link from "next/link";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { HashOutline, ReplyOutline, TickCircleOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { calculateTimeAgo, cn } from "@plane/utils";
import { BookmarkGlyph } from "@plivix/icons/glyphs";
import { useUserPermissions } from "@/hooks/store/user";
import { chatService } from "@/services/chat.service";
import type { TThread } from "@/services/chat.service";
import { showFailure } from "../form-dialog";
import { TEXT_FIELD } from "../people-field";
import { SectionPage } from "../section-page";
import { ChannelIcon } from "./channel-icon";
import { FoundMessage } from "./found-message";
import { chatUrl, useChannels, useSaved, useThreads } from "./use-chat";
import { useNewChat } from "./use-new-chat";

const ICON = "size-4 shrink-0 text-tertiary";
type Props = { workspaceSlug: string };

function Empty({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 pt-20 text-center">
      <span className="mb-1 grid size-14 place-items-center rounded-2xl bg-accent-subtle text-accent-primary">
        {icon}
      </span>
      <h2 className="text-body-md-semibold text-primary">{title}</h2>
      <p className="max-w-sm text-body-xs-regular text-secondary">{children}</p>
    </div>
  );
}

const Column = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-4 md:p-6">{children}</div>
);

const State = ({ error, isLoading }: { error: unknown; isLoading: boolean }) =>
  error ? (
    <p role="alert" className="text-body-xs-regular text-secondary">
      This could not be loaded. Check your connection.
    </p>
  ) : (
    isLoading && <p className="text-body-xs-regular text-tertiary">Loading…</p>
  );

/** The threads that the person takes part in */
export const RepliesPage = observer(function RepliesPage({ workspaceSlug }: Props) {
  const { threads, error, refresh } = useThreads(workspaceSlug);
  const [isAll, setIsAll] = useState(false);
  const unread = (threads ?? []).filter(({ is_unread }) => is_unread);
  const shown = isAll ? threads : unread;

  const read = async (rows: TThread[]) => {
    try {
      await Promise.all(rows.map((thread) => chatService.readThread(workspaceSlug, thread)));
    } catch (failure) {
      showFailure(failure);
    }
    await refresh();
  };

  return (
    <SectionPage
      icon={<ReplyOutline className={ICON} />}
      title="Replies"
      actions={
        unread.length > 0 && (
          <Button
            variant="secondary"
            size="sm"
            stretch="auto"
            label="Mark all as read"
            onClick={() => void read(unread)}
          />
        )
      }
    >
      <Column>
        <div role="tablist" className="flex gap-1">
          {[false, true].map((all) => (
            <button
              key={String(all)}
              type="button"
              role="tab"
              aria-selected={isAll === all}
              onClick={() => setIsAll(all)}
              className={cn(
                "h-8 rounded-md px-3 text-body-xs-medium",
                isAll === all
                  ? "bg-accent-subtle text-accent-primary"
                  : "text-secondary hover:bg-layer-transparent-hover"
              )}
            >
              {all ? "All" : `Unread${unread.length ? ` ${unread.length}` : ""}`}
            </button>
          ))}
        </div>
        <State error={error} isLoading={!threads} />
        {shown?.map((thread) => (
          <FoundMessage
            key={thread.id}
            workspaceSlug={workspaceSlug}
            message={thread}
            isUnread={thread.is_unread}
            actions={
              thread.is_unread && (
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={TickCircleOutline} />}
                  aria-label="Mark as read"
                  onClick={() => void read([thread])}
                />
              )
            }
          >
            <p className="mt-1 text-body-xs-medium text-accent-primary">
              {thread.reply_count} {thread.reply_count === 1 ? "reply" : "replies"}
              <span className="ml-2 text-caption-md-regular text-tertiary">
                {thread.last_reply_at && `Last reply ${calculateTimeAgo(thread.last_reply_at)}`}
              </span>
            </p>
          </FoundMessage>
        ))}
        {shown?.length === 0 && (
          <Empty icon={<ReplyOutline className="size-7" />} title="You're all caught up">
            Replies to your messages, and to threads that you are in, show here.
          </Empty>
        )}
      </Column>
    </SectionPage>
  );
});

/** The messages that the person keeps for later */
export const SavedPage = observer(function SavedPage({ workspaceSlug }: Props) {
  const { messages, error, refresh } = useSaved(workspaceSlug);
  return (
    <SectionPage icon={<BookmarkGlyph className={ICON} />} title="Saved">
      <Column>
        <State error={error} isLoading={!messages} />
        {messages?.map((message) => (
          <FoundMessage
            key={message.id}
            workspaceSlug={workspaceSlug}
            message={message}
            actions={
              <IconButton
                variant="ghost"
                size="sm"
                icon={<Icon icon={TickCircleOutline} />}
                aria-label="Done, remove from saved"
                onClick={() =>
                  void chatService
                    .save(workspaceSlug, message)
                    .then(() => refresh())
                    .catch(showFailure)
                }
              />
            }
          />
        ))}
        {messages?.length === 0 && (
          <Empty icon={<BookmarkGlyph className="size-7" />} title="Nothing saved yet">
            Save a message to come back to it later. Only you can see this list.
          </Empty>
        )}
      </Column>
    </SectionPage>
  );
});

/** All channels that the person can open, also the ones they are not in */
export const ChannelsPage = observer(function ChannelsPage({ workspaceSlug }: Props) {
  const { channels, error, mutate } = useChannels(workspaceSlug);
  const { newChannel, dialog } = useNewChat(workspaceSlug);
  const { allowPermissions } = useUserPermissions();
  const [search, setSearch] = useState("");
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const words = search.trim().toLowerCase();
  const found = orderBy(
    (channels ?? []).filter(
      ({ is_direct, name, topic }) => !is_direct && `${name} ${topic}`.toLowerCase().includes(words)
    ),
    [({ name }) => name.toLowerCase()]
  );
  return (
    <SectionPage
      icon={<HashOutline className={ICON} />}
      title="All channels"
      actions={
        isMember && <Button variant="primary" size="sm" stretch="auto" label="New channel" onClick={newChannel} />
      }
    >
      {dialog}
      <Column>
        <input
          type="search"
          aria-label="Search channels"
          placeholder="Search channels"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className={TEXT_FIELD}
        />
        <State error={error} isLoading={!channels} />
        <ul className="divide-y divide-subtle overflow-hidden rounded-xl border border-subtle empty:hidden">
          {found.map((channel) => (
            <li
              key={channel.id}
              className="relative flex items-center gap-3 px-4 py-3 hover:bg-layer-transparent-hover"
            >
              <ChannelIcon channel={channel} />
              <div className="min-w-0 flex-1">
                <Link
                  href={chatUrl(workspaceSlug, channel.id)}
                  className="block truncate text-body-sm-medium text-primary outline-none after:absolute after:inset-0 focus-visible:underline"
                >
                  {channel.name}
                </Link>
                <p className="truncate text-caption-md-regular text-tertiary">
                  {[
                    `${channel.member_ids.length} ${channel.member_ids.length === 1 ? "person" : "people"}`,
                    channel.topic,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {channel.is_member ? (
                <span className="text-caption-md-medium text-success-primary">Joined</span>
              ) : (
                <span className="relative z-[1]">
                  <Button
                    variant="secondary"
                    size="sm"
                    stretch="auto"
                    label="Join"
                    aria-label={`Join ${channel.name}`}
                    onClick={() =>
                      void chatService
                        .join(workspaceSlug, channel.id)
                        .then(() => mutate())
                        .catch(showFailure)
                    }
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
        {channels && !found.length && (
          <Empty icon={<HashOutline className="size-7" />} title="No channels here">
            {words ? "Nothing has this name." : "A channel is a place for one subject, such as a project or a team."}
          </Empty>
        )}
      </Column>
    </SectionPage>
  );
});
