/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { useAppRouter } from "@/hooks/use-app-router";
import { ChatDialog } from "./chat-dialog";
import type { TChatDialog } from "./chat-dialog";
import { chatUrl, useChannels } from "./use-chat";

/** The window for a new channel or conversation. It opens what was made. */
export const useNewChat = (workspaceSlug: string) => {
  const router = useAppRouter();
  const { mutate } = useChannels(workspaceSlug);
  const [dialog, setDialog] = useState<TChatDialog | undefined>();
  return {
    newChannel: () => setDialog({ type: "channel" }),
    newMessage: () => setDialog({ type: "direct" }),
    dialog: (
      <ChatDialog
        workspaceSlug={workspaceSlug}
        dialog={dialog}
        onClose={() => setDialog(undefined)}
        onSaved={(channel) => {
          void mutate((rows) => [...(rows ?? []).filter(({ id }) => id !== channel.id), channel]);
          router.push(chatUrl(workspaceSlug, channel.id));
        }}
      />
    ),
  };
};
