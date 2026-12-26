/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { Avatar } from "@makeplane/propel/components/avatar";
import { AddOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import type { TChannel } from "@/services/chat.service";
import { ChatDialog } from "../chat/chat-dialog";
import type { TChatDialog } from "../chat/chat-dialog";
import { ChannelIcon } from "../chat/chat-page";
import { chatUrl, countOf, useChannelName, useChannels } from "../chat/use-chat";
import { SidebarRow } from "./row";
import { SidebarGroup } from "./sidebar-group";

/** Channels and conversations in the sidebar */
export const ChatTree = observer(function ChatTree() {
  const { workspaceSlug: slug, channelId } = useParams();
  const workspaceSlug = slug?.toString() ?? "";
  const router = useAppRouter();
  const { channels, mutate } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  const { allowPermissions } = useUserPermissions();
  const [dialog, setDialog] = useState<TChatDialog | undefined>();
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  if (!channels) return null;

  const iconOf = (channel: TChannel) => {
    const others = channel.member_ids.filter((id) => id !== me?.id);
    if (!channel.is_direct || others.length > 1) return <ChannelIcon channel={channel} className="size-4" />;
    const person = getUserDetails(others[0] ?? me?.id ?? "");
    return (
      <Avatar
        size="xs"
        alt=""
        fallback={person?.display_name[0]?.toUpperCase()}
        src={getFileURL(person?.avatar_url ?? "")}
      />
    );
  };
  const row = (channel: TChannel) => (
    <SidebarRow
      key={channel.id}
      href={chatUrl(workspaceSlug, channel.id)}
      icon={iconOf(channel)}
      label={nameOf(channel)}
      isActive={channelId?.toString() === channel.id}
      isUnread={channel.unread > 0 && !channel.is_muted}
      isFaded={channel.is_muted || !channel.is_member}
      badge={countOf(channel)}
    />
  );
  // The channels that the person is in come first, then those they can join
  const named = orderBy(
    channels.filter(({ is_direct }) => !is_direct),
    ["is_member", "name"],
    ["desc", "asc"]
  );
  const conversations = orderBy(
    channels.filter((channel) => channel.is_direct && (channel.last_message_at || channel.id === channelId)),
    [({ last_message_at }) => new Date(last_message_at ?? 0).getTime()],
    ["desc"]
  );

  return (
    <>
      <ChatDialog
        workspaceSlug={workspaceSlug}
        dialog={dialog}
        onClose={() => setDialog(undefined)}
        onSaved={(channel) => {
          void mutate((rows) => [...(rows ?? []).filter(({ id }) => id !== channel.id), channel]);
          router.push(chatUrl(workspaceSlug, channel.id));
        }}
      />
      {(isMember || named.length > 0) && (
        <SidebarGroup
          id="channels"
          title="Channels"
          action={isMember ? { label: "New channel", onClick: () => setDialog({ type: "channel" }) } : undefined}
        >
          {named.map(row)}
          {isMember && !named.length && (
            <SidebarRow
              href="#"
              icon={<AddOutline className="size-4" />}
              label="Add channel"
              onClick={() => setDialog({ type: "channel" })}
            />
          )}
        </SidebarGroup>
      )}
      <SidebarGroup
        id="direct"
        title="Direct messages"
        action={{ label: "New message", onClick: () => setDialog({ type: "direct" }) }}
      >
        {conversations.map(row)}
      </SidebarGroup>
    </>
  );
});
