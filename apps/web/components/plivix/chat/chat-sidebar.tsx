/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { usePathname } from "next/navigation";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { AddOutline, ChatOutline, HashOutline, ListOutline, ReplyOutline } from "@makeplane/propel/icons";
import { BookmarkGlyph } from "@plivix/icons/glyphs";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useUserPermissions } from "@/hooks/store/user";
import { ChatTree } from "../sidebar/chat-tree";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar } from "../sidebar/section-sidebar";
import { useThreads } from "./use-chat";
import { useNewChat } from "./use-new-chat";

/** Replies and saved messages, the lines above the channels */
export const ChatLinks = observer(function ChatLinks({ workspaceSlug }: { workspaceSlug: string }) {
  const pathname = usePathname().replace(/\/$/, "");
  const { threads } = useThreads(workspaceSlug);
  const base = `/${workspaceSlug}/chat`;
  return (
    <div className="flex flex-col gap-0.5">
      <SidebarRow
        href={`${base}/replies`}
        icon={<ReplyOutline className="size-4" />}
        label="Replies"
        isActive={pathname === `${base}/replies`}
        badge={threads?.filter(({ is_unread }) => is_unread).length}
      />
      <SidebarRow
        href={`${base}/saved`}
        icon={<BookmarkGlyph className="size-4" />}
        label="Saved"
        isActive={pathname === `${base}/saved`}
      />
      <SidebarRow
        href={`${base}/channels`}
        icon={<ListOutline className="size-4" />}
        label="All channels"
        isActive={pathname === `${base}/channels`}
      />
    </div>
  );
});

/** The button that starts a conversation or a channel */
export const CreateChat = observer(function CreateChat({ workspaceSlug }: { workspaceSlug: string }) {
  const { newChannel, newMessage, dialog } = useNewChat(workspaceSlug);
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions([EUserPermissions.ADMIN, EUserPermissions.MEMBER], EUserPermissionsLevel.WORKSPACE);
  return (
    <>
      {dialog}
      <Menu>
        <MenuTrigger
          render={<IconButton variant="primary" size="sm" icon={<Icon icon={AddOutline} />} aria-label="Create" />}
        />
        <MenuContent side="bottom" align="end">
          <MenuItem icon={<Icon icon={ChatOutline} />} label="Message" onClick={newMessage} />
          {isMember && <MenuItem icon={<Icon icon={HashOutline} />} label="Channel" onClick={newChannel} />}
        </MenuContent>
      </Menu>
    </>
  );
});

export const ChatSidebar = ({ workspaceSlug }: { workspaceSlug: string }) => (
  <SectionSidebar title="Chat" create={<CreateChat workspaceSlug={workspaceSlug} />}>
    <ChatLinks workspaceSlug={workspaceSlug} />
    <ChatTree />
  </SectionSidebar>
);
