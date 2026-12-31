/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { AddOutline, GroupOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useMember } from "@/hooks/store/use-member";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import type { TChannel } from "@/services/chat.service";
import { ChannelPicture, PersonPicture } from "../chat/channel-icon";
import { chatUrl, countOf, useChannelName, useChannels } from "../chat/use-chat";
import { useNewChat } from "../chat/use-new-chat";
import { useOffice } from "../office/use-office";
import { SidebarRow } from "./row";
import { SidebarGroup } from "./sidebar-group";

/** So many people without a conversation show at first */
const PEOPLE_AT_FIRST = 15;

/** Channels, conversations and everyone else of the workspace in the sidebar */
export const ChatTree = observer(function ChatTree() {
  const { workspaceSlug: slug, channelId } = useParams();
  const workspaceSlug = slug?.toString() ?? "";
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { allowPermissions } = useUserPermissions();
  const { data: me } = useUser();
  const {
    getUserDetails,
    workspace: { workspaceMemberIds, isUserSuspended },
  } = useMember();
  const [isEveryoneShown, setIsEveryoneShown] = useState(false);
  const { newChannel, newMessage, openPerson, dialog } = useNewChat(workspaceSlug);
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
  // Each person of the workspace has one line: their conversation, or their name while nothing is written yet
  const personIn = ({ is_direct, member_ids }: TChannel) =>
    is_direct && member_ids.length === 2 ? member_ids.find((id) => id !== me?.id) : undefined;
  const written = new Set(channels.filter(({ last_message_at }) => last_message_at).map(personIn));
  const people = (workspaceMemberIds ?? []).filter(
    (id) => id !== me?.id && !written.has(id) && !isUserSuspended(id, workspaceSlug)
  );
  const isPersonShown = (channel: TChannel) => people.includes(personIn(channel) ?? "");
  const conversations = orderBy(
    channels.filter(
      (channel) =>
        channel.is_direct && (channel.last_message_at || (channel.id === channelId && !isPersonShown(channel)))
    ),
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
        {(isEveryoneShown ? people : people.slice(0, PEOPLE_AT_FIRST)).map((id) => {
          const channel = channels.find((conversation) => personIn(conversation) === id);
          return (
            <SidebarRow
              key={id}
              href={channel ? chatUrl(workspaceSlug, channel.id) : `/${workspaceSlug}/chat/`}
              icon={<PersonPicture id={id} isOnline={onlineIds.includes(id)} />}
              label={getUserDetails(id)?.display_name ?? ""}
              isActive={!!channel && channelId?.toString() === channel.id}
              onClick={channel ? undefined : () => void openPerson(id)}
            />
          );
        })}
        {!isEveryoneShown && people.length > PEOPLE_AT_FIRST && (
          <SidebarRow
            href="#"
            icon={<GroupOutline className="size-4" />}
            label={`Show ${people.length - PEOPLE_AT_FIRST} more`}
            onClick={() => setIsEveryoneShown(true)}
          />
        )}
      </SidebarGroup>
    </>
  );
});
