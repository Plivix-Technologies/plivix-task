/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { setToast } from "@plane/blocks/toast";
import { useAppRouter } from "@/hooks/use-app-router";
import { chatService } from "@/services/chat.service";
import type { TChannel } from "@/services/chat.service";
import { ChatDialog } from "./chat-dialog";
import type { TChatDialog } from "./chat-dialog";
import { chatUrl, useChannels } from "./use-chat";

/** The window for a new channel or conversation. It opens what was made. */
export const useNewChat = (workspaceSlug: string) => {
  const router = useAppRouter();
  const { mutate } = useChannels(workspaceSlug);
  const [dialog, setDialog] = useState<TChatDialog | undefined>();
  const open = (channel: TChannel) => {
    void mutate((rows) => [...(rows ?? []).filter(({ id }) => id !== channel.id), channel], { revalidate: false });
    router.push(chatUrl(workspaceSlug, channel.id));
  };
  return {
    /** Opens the conversation with one person. They see nothing of it until something is written. */
    openPerson: async (userId: string) => {
      try {
        open(await chatService.openDirect(workspaceSlug, [userId]));
      } catch {
        setToast({ type: "error", title: "Could not open the chat", message: "Please try again." });
      }
    },
    newChannel: () => setDialog({ type: "channel" }),
    newMessage: () => setDialog({ type: "direct" }),
    dialog: (
      <ChatDialog workspaceSlug={workspaceSlug} dialog={dialog} onClose={() => setDialog(undefined)} onSaved={open} />
    ),
  };
};
