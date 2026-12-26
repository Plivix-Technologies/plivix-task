/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { AddOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useUserPermissions } from "@/hooks/store/user";
import type { TChannel } from "@/services/chat.service";
import { ChannelPicture } from "../chat/channel-icon";
import { chatUrl, countOf, useChannelName, useChannels } from "../chat/use-chat";
import { useNewChat } from "../chat/use-new-chat";
import { useOffice } from "../office/use-office";
import { SidebarRow } from "./row";
import { SidebarGroup } from "./sidebar-group";

/** Channels and conversations in the sidebar */
export const ChatTree = observer(function ChatTree() {
  const { workspaceSlug: slug, channelId } = useParams();
  const workspaceSlug = slug?.toString() ?? "";
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { allowPermissions } = useUserPermissions();
  const { newChannel, newMessage, dialog } = useNewChat(workspaceSlug);
  const onlineIds = useOffice(workspaceSlug).office?.people.map(({ user_id }) => user_id) ?? [];
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  if (!channels) return null;

  const row = (channel: TChannel) => (
    <SidebarRow
      key={channel.id}
      href={chatUrl(workspaceSlug, channel.id)}
      icon={<ChannelPicture channel={channel} onlineIds={onlineIds} />}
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
      {dialog}
      {(isMember || named.length > 0) && (
        <SidebarGroup
          id="channels"
          title="Channels"
          action={isMember ? { label: "New channel", onClick: newChannel } : undefined}
        >
          {named.map(row)}
          {isMember && !named.length && (
            <SidebarRow href="#" icon={<AddOutline className="size-4" />} label="Add channel" onClick={newChannel} />
          )}
        </SidebarGroup>
      )}
      <SidebarGroup id="direct" title="Direct messages" action={{ label: "New message", onClick: newMessage }}>
        {conversations.map(row)}
      </SidebarGroup>
    </>
  );
});
