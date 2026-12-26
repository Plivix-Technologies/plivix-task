/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Command } from "cmdk";
import { observer } from "mobx-react";
import { Avatar } from "@makeplane/propel/components/avatar";
import { calculateTimeAgo, getFileURL } from "@plane/utils";
import { PowerKModalCommandItem } from "@/components/power-k/ui/modal/command-item";
import { useMember } from "@/hooks/store/use-member";
import { useAppRouter } from "@/hooks/use-app-router";
import type { TChannel, TMessage } from "@/services/chat.service";
import { ChannelIcon } from "../chat/channel-icon";
import { chatUrl, messageUrl, textOf, useChannelName } from "../chat/use-chat";
import { FOUND } from "./kinds";

type Props = {
  workspaceSlug: string;
  channels: TChannel[];
  allChannels: TChannel[];
  messages: TMessage[];
  onChoose: () => void;
};

/** The channels and the messages that a search finds */
export const ChatResults = observer(function ChatResults(props: Props) {
  const { workspaceSlug, channels, allChannels, messages, onChoose } = props;
  const router = useAppRouter();
  const { getUserDetails } = useMember();
  const nameOf = useChannelName();
  const open = (url: string) => {
    onChoose();
    router.push(url);
  };

  return (
    <>
      {messages.length > 0 && (
        <Command.Group heading="Messages">
          {messages.map((message) => {
            const author = getUserDetails(message.created_by ?? "");
            const channel = allChannels.find(({ id }) => id === message.channel_id);
            const text = textOf(message.html) || message.files.map(({ name }) => name).join(", ");
            return (
              <PowerKModalCommandItem
                key={message.id}
                value={`${FOUND}${message.id}`}
                iconNode={
                  <Avatar
                    size="sm"
                    alt=""
                    fallback={author?.display_name[0]?.toUpperCase()}
                    src={getFileURL(author?.avatar_url ?? "")}
                  />
                }
                label={
                  <>
                    <span className="font-medium text-primary">{author?.display_name ?? "Someone who left"}</span>{" "}
                    {text}
                    <span className="text-tertiary">
                      {channel && ` · ${nameOf(channel)}`} · {calculateTimeAgo(message.created_at)}
                    </span>
                  </>
                }
                onSelect={() => open(messageUrl(workspaceSlug, message))}
              />
            );
          })}
        </Command.Group>
      )}
      {channels.length > 0 && (
        <Command.Group heading="Channels">
          {channels.map((channel) => (
            <PowerKModalCommandItem
              key={channel.id}
              value={`${FOUND}${channel.id}`}
              iconNode={<ChannelIcon channel={channel} className="size-3.5" />}
              label={nameOf(channel)}
              onSelect={() => open(chatUrl(workspaceSlug, channel.id))}
            />
          ))}
        </Command.Group>
      )}
    </>
  );
});
