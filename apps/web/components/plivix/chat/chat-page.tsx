/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@makeplane/propel/components/button";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Icon } from "@makeplane/propel/components/icon";
import type { IconGlyph } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import {
  AttachOutline,
  ChatOutline,
  DeleteOutline,
  EditOutline,
  LogOutOutline,
  MembersOutline,
  MoreHorizontalOutline,
  PinOutline,
  SearchOutline,
  UserPlusOutline,
} from "@makeplane/propel/icons";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { getFileURL } from "@plane/utils";
import { AppHeader } from "@/components/core/app-header";
import { ContentWrapper } from "@/components/core/content-wrapper";
import { PageHead } from "@/components/core/page-title";
import { CreateUpdateIssueModal } from "@/components/issues/issue-modal/modal";
import { useMember } from "@/hooks/store/use-member";
import { useProject } from "@/hooks/store/use-project";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { chatService } from "@/services/chat.service";
import type { TChannel, TMessage } from "@/services/chat.service";
import { SectionHeader } from "../header/section-header";
import { SectionPage } from "../section-page";
import { useIsPhone } from "../use-is-phone";
import { ChannelIcon } from "./channel-icon";
import { ChannelPanel, PANELS } from "./channel-panel";
import type { TPanel } from "./channel-panel";
import { ChatDialog } from "./chat-dialog";
import type { TChatDialog } from "./chat-dialog";
import { showFailure } from "../form-dialog";
import { clearNotifications } from "../push";
import { Composer } from "./composer";
import { PersonDialog } from "../people/person-dialog";
import { useCanEditPerson } from "../people/use-can-edit-person";
import { ForwardDialog } from "./forward-dialog";
import { MessageList } from "./message-list";
import type { TMessageActions } from "./message-item";
import { ThreadPanel } from "./thread-panel";
import { chatUrl, keepLastChannel, textOf, useChannelName, useChannels, useMessages } from "./use-chat";

/** A task from a message: its first line is the name, and what does not fit in a name is the description */
const taskOf = ({ html }: TMessage) => {
  const text = textOf(html);
  const isOneLine = text.length <= 255 && !/<(img|image-component|li|pre|br)|<\/p>.*<p/s.test(html);
  return { name: text.slice(0, 255), description_html: isOneLine ? "<p></p>" : html };
};

const PANEL_BUTTONS: [TPanel, IconGlyph][] = [
  ["search", SearchOutline],
  ["pins", PinOutline],
  ["files", AttachOutline],
];

const Conversation = observer(function Conversation({
  workspaceSlug,
  channel,
}: {
  workspaceSlug: string;
  channel: TChannel;
}) {
  const router = useAppRouter();
  const params = useSearchParams();
  const thread = params.get("thread") ?? undefined;
  const panel = Object.keys(PANELS).find((key): key is TPanel => key === params.get("panel"));
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  const isPhone = useIsPhone();
  const { allowPermissions } = useUserPermissions();
  const { joinedProjectIds } = useProject();
  const { mutate, markRead } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const chat = useMessages(workspaceSlug, channel.id);
  const [dialog, setDialog] = useState<TChatDialog | undefined>();
  const [isDeleting, setIsDeleting] = useState(false);
  const [taskFrom, setTaskFrom] = useState<TMessage | undefined>();
  // The line "New" stays where it was when the person came in
  const [readUntil, setReadUntil] = useState(channel.last_read_at);
  // A message that the person marked as unread stays so until they come back
  const [isKeptUnread, setIsKeptUnread] = useState(false);
  const [editedId, setEditedId] = useState<string | undefined>();
  const [forwarded, setForwarded] = useState<TMessage | undefined>();

  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE);
  const isMember = isAdmin || allowPermissions([EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const canDeleteAll = isAdmin && !channel.is_direct;
  const isOwner = isAdmin || channel.created_by === me?.id;
  const name = nameOf(channel);
  const title = channel.is_direct ? name : `#${name}`;
  const canEditPerson = useCanEditPerson();
  const other = channel.is_direct && channel.member_ids.length === 2 && channel.member_ids.find((id) => id !== me?.id);
  const newest = chat.messages.at(-1)?.created_at;

  useEffect(() => keepLastChannel(workspaceSlug, channel.id), [workspaceSlug, channel.id]);

  // Everything that came in while the person looks at it is read
  useEffect(() => {
    const read = () => {
      if (document.visibilityState !== "visible") return;
      clearNotifications(channel.id).catch(() => {});
      if (isKeptUnread || !channel.is_member || !newest) return;
      if (!channel.unread && !channel.unread_mentions) return;
      const last = channel.last_message_at ?? newest;
      void markRead(channel, new Date(last) > new Date(newest) ? last : newest);
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [channel, newest, isKeptUnread, markRead]);

  const run = async (request: Promise<unknown>) => {
    try {
      await request;
      await mutate();
    } catch (error) {
      showFailure(error);
    }
  };
  const openPanel = (next?: TPanel) =>
    router.replace(chatUrl(workspaceSlug, channel.id) + (next ? `?panel=${next}` : ""));
  const togglePanel = (next: TPanel) => openPanel(panel === next && !thread ? undefined : next);
  const actions: TMessageActions = {
    onCreateTask: isMember && joinedProjectIds.length > 0 ? setTaskFrom : undefined,
    onForward: setForwarded,
    onMarkUnread: channel.is_member
      ? (message) => {
          setIsKeptUnread(true);
          setReadUntil(new Date(new Date(message.created_at).getTime() - 1).toISOString());
          void run(chatService.markUnread(workspaceSlug, message));
        }
      : undefined,
  };

  return (
    <>
      <PageHead title={title} />
      <ChatDialog
        workspaceSlug={workspaceSlug}
        dialog={dialog}
        onClose={() => setDialog(undefined)}
        onSaved={() => void mutate()}
      />
      {editedId && (
        <PersonDialog workspaceSlug={workspaceSlug} userId={editedId} onClose={() => setEditedId(undefined)} />
      )}
      <ConfirmDialog
        isOpen={isDeleting}
        handleClose={() => setIsDeleting(false)}
        handleSubmit={async () => {
          setIsDeleting(false);
          router.push(`/${workspaceSlug}/`);
          await run(chatService.deleteChannel(workspaceSlug, channel.id));
        }}
        isSubmitting={false}
        primaryButtonText={{ default: "Delete channel" }}
        title="Delete channel"
        content={`#${channel.name} and all its messages will be deleted for everyone. This can't be undone.`}
      />
      <CreateUpdateIssueModal
        isOpen={!!taskFrom}
        onClose={() => setTaskFrom(undefined)}
        data={taskFrom && taskOf(taskFrom)}
      />
      <ForwardDialog workspaceSlug={workspaceSlug} message={forwarded} onClose={() => setForwarded(undefined)} />
      <AppHeader
        header={
          <SectionHeader icon={<ChannelIcon channel={channel} />} title={name}>
            {channel.topic && (
              <span className="hidden max-w-80 truncate text-body-xs-regular text-tertiary lg:block">
                {channel.topic}
              </span>
            )}
            {!channel.is_direct && (
              <button
                type="button"
                aria-label={`People, ${channel.member_ids.length}`}
                aria-pressed={panel === "people"}
                onClick={() => togglePanel("people")}
                className="flex h-7 items-center gap-1.5 rounded-md px-1.5 text-caption-md-medium text-secondary hover:bg-layer-transparent-hover max-md:hidden"
              >
                <span className="flex -space-x-1">
                  {channel.member_ids.slice(0, 3).map((id) => (
                    <Avatar
                      key={id}
                      size="xs"
                      alt=""
                      fallback={getUserDetails(id)?.display_name[0]?.toUpperCase()}
                      src={getFileURL(getUserDetails(id)?.avatar_url ?? "")}
                    />
                  ))}
                </span>
                {channel.member_ids.length}
              </button>
            )}
            <span className="flex items-center max-md:hidden">
              {PANEL_BUTTONS.map(([key, glyph]) => (
                <IconButton
                  key={key}
                  variant="ghost"
                  size="sm"
                  icon={<Icon icon={glyph} />}
                  aria-label={PANELS[key]}
                  aria-pressed={panel === key}
                  onClick={() => togglePanel(key)}
                />
              ))}
            </span>
            {(channel.is_member || isPhone) && (
              <Menu>
                <MenuTrigger
                  render={
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Icon icon={MoreHorizontalOutline} />}
                      aria-label="Channel options"
                    />
                  }
                />
                <MenuContent side="bottom" align="end">
                  {isPhone && (
                    <>
                      <MenuItem
                        icon={<Icon icon={MembersOutline} />}
                        label={PANELS.people}
                        onClick={() => openPanel("people")}
                      />
                      {PANEL_BUTTONS.map(([key, glyph]) => (
                        <MenuItem
                          key={key}
                          icon={<Icon icon={glyph} />}
                          label={PANELS[key]}
                          onClick={() => openPanel(key)}
                        />
                      ))}
                      <MenuSeparator />
                    </>
                  )}
                  {channel.is_member && (
                    <MenuItem
                      label={channel.is_muted ? "Turn notifications on" : "Mute"}
                      onClick={() => void run(chatService.mute(workspaceSlug, channel.id, !channel.is_muted))}
                    />
                  )}
                  {other && canEditPerson(other) && (
                    <MenuItem
                      icon={<Icon icon={EditOutline} />}
                      label="Edit details"
                      onClick={() => setEditedId(other)}
                    />
                  )}
                  {!channel.is_direct && channel.is_member && isMember && (
                    <>
                      <MenuItem
                        icon={<Icon icon={UserPlusOutline} />}
                        label="Add people"
                        onClick={() => setDialog({ type: "people", channel })}
                      />
                      <MenuItem
                        icon={<Icon icon={EditOutline} />}
                        label="Edit channel"
                        onClick={() => setDialog({ type: "edit", channel })}
                      />
                    </>
                  )}
                  {!channel.is_direct && channel.is_member && (
                    <>
                      <MenuSeparator />
                      <MenuItem
                        icon={<Icon icon={LogOutOutline} />}
                        label="Leave channel"
                        onClick={() => {
                          if (channel.is_private) router.push(`/${workspaceSlug}/`);
                          void run(chatService.leave(workspaceSlug, channel.id));
                        }}
                      />
                      {isMember && isOwner && (
                        <MenuItem
                          icon={<Icon icon={DeleteOutline} />}
                          label="Delete channel"
                          onClick={() => setIsDeleting(true)}
                        />
                      )}
                    </>
                  )}
                </MenuContent>
              </Menu>
            )}
          </SectionHeader>
        }
      />
      <ContentWrapper>
        <div className="relative flex size-full overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col">
            <MessageList
              workspaceSlug={workspaceSlug}
              chat={chat}
              intro={
                <div className="flex flex-col gap-1 px-4 pt-8 md:px-5">
                  <span className="mb-1 grid size-12 place-items-center rounded-xl bg-accent-subtle text-accent-primary">
                    <ChannelIcon channel={channel} className="size-6" />
                  </span>
                  <h2 className="text-heading-sm-semibold text-primary">{title}</h2>
                  <p className="text-body-xs-regular text-secondary">
                    {channel.topic ||
                      (channel.is_direct
                        ? "Only the people in this conversation can read it."
                        : `This is the start of #${name}.`)}
                  </p>
                </div>
              }
              readUntil={readUntil}
              userId={me?.id}
              canWrite={channel.is_member}
              canDeleteAll={canDeleteAll}
              onReply={(message) => router.replace(chatUrl(workspaceSlug, channel.id, message.parent_id ?? message.id))}
              actions={actions}
            />
            <div className="shrink-0 px-4 pb-4 md:px-5">
              {channel.is_member ? (
                <Composer
                  id={`message-${channel.id}`}
                  workspaceSlug={workspaceSlug}
                  channelId={channel.id}
                  placeholder={`Write to ${title}`}
                  onSubmit={async (html, fileIds) => {
                    await chatService.createMessage(workspaceSlug, channel.id, { html, file_ids: fileIds });
                    await Promise.all([chat.refresh(), mutate()]);
                  }}
                />
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-subtle bg-layer-1 px-4 py-3">
                  <p className="text-body-xs-regular text-secondary">Join #{name} to write in it.</p>
                  <Button
                    variant="primary"
                    size="md"
                    stretch="auto"
                    label="Join channel"
                    onClick={() => void run(chatService.join(workspaceSlug, channel.id))}
                  />
                </div>
              )}
            </div>
          </div>
          {thread ? (
            <ThreadPanel
              key={thread}
              workspaceSlug={workspaceSlug}
              channelId={channel.id}
              channelTitle={title}
              parentId={thread}
              userId={me?.id}
              canWrite={channel.is_member}
              canDeleteAll={canDeleteAll}
              onClose={() => openPanel()}
              onChanged={() => void chat.refresh()}
              actions={actions}
            />
          ) : (
            panel && (
              <ChannelPanel
                key={panel}
                panel={panel}
                workspaceSlug={workspaceSlug}
                channel={channel}
                onAddPeople={
                  isMember && channel.is_member && !channel.is_direct
                    ? () => setDialog({ type: "people", channel })
                    : undefined
                }
                onClose={() => openPanel()}
              />
            )
          )}
        </div>
      </ContentWrapper>
    </>
  );
});

export const ChatPage = observer(function ChatPage(props: { workspaceSlug: string; channelId: string }) {
  const { workspaceSlug, channelId } = props;
  const { channels, error } = useChannels(workspaceSlug);
  const channel = channels?.find(({ id }) => id === channelId);
  if (channel) return <Conversation key={channel.id} workspaceSlug={workspaceSlug} channel={channel} />;
  return (
    <SectionPage icon={<ChatOutline className="size-4 shrink-0 text-tertiary" />} title="Chat">
      <p className="p-5 text-body-xs-regular text-secondary">
        {channels
          ? "This channel is not there anymore, or you are not in it."
          : error
            ? "The chat could not be loaded. Check your connection."
            : "Loading…"}
      </p>
    </SectionPage>
  );
});
