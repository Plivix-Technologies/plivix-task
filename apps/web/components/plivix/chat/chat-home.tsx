/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect } from "react";
import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
import { ChatOutline } from "@makeplane/propel/icons";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useUserPermissions } from "@/hooks/store/user";
import { useAppRouter } from "@/hooks/use-app-router";
import { SectionPage } from "../section-page";
import { ChatTree } from "../sidebar/chat-tree";
import { useIsPhone } from "../use-is-phone";
import { ChatLinks, CreateChat } from "./chat-sidebar";
import { chatUrl, lastChannel, useChannels } from "./use-chat";
import { useNewChat } from "./use-new-chat";

/** Opens the channel where the person was. On a phone it is the list of channels. */
export const ChatHome = observer(function ChatHome({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const isPhone = useIsPhone();
  const { channels } = useChannels(workspaceSlug);
  const { newChannel, newMessage, dialog } = useNewChat(workspaceSlug);
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  const last = lastChannel(workspaceSlug);
  const channel =
    channels?.find(({ id }) => id === last) ?? channels?.find(({ is_member }) => is_member) ?? channels?.[0];

  useEffect(() => {
    if (!isPhone && channel) router.replace(chatUrl(workspaceSlug, channel.id));
  }, [isPhone, channel, router, workspaceSlug]);

  if (isPhone)
    return (
      <SectionPage
        icon={<ChatOutline className="size-4 text-tertiary" />}
        title="Chat"
        actions={<CreateChat workspaceSlug={workspaceSlug} />}
      >
        <div className="flex flex-col gap-3 px-2 py-3">
          <ChatLinks workspaceSlug={workspaceSlug} />
          <ChatTree />
        </div>
      </SectionPage>
    );
  return (
    <SectionPage icon={<ChatOutline className="size-4 text-tertiary" />} title="Chat">
      {dialog}
      {channels && !channel && (
        <div className="flex flex-col items-center gap-3 px-5 pt-24 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-accent-subtle text-accent-primary">
            <ChatOutline className="size-7" />
          </span>
          <h2 className="text-heading-sm-semibold text-primary">Talk with your team</h2>
          <p className="max-w-sm text-body-xs-regular text-secondary">
            Make a channel for a subject or a project, or write to one person.
          </p>
          <div className="flex gap-2">
            {isMember && <Button variant="primary" size="md" stretch="auto" label="New channel" onClick={newChannel} />}
            <Button variant="secondary" size="md" stretch="auto" label="New message" onClick={newMessage} />
          </div>
        </div>
      )}
    </SectionPage>
  );
});
