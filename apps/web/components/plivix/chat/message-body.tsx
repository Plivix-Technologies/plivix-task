/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { LiteTextEditor } from "@/components/editor/lite-text";
import { useWorkspace } from "@/hooks/store/use-workspace";
import type { TMessage } from "@/services/chat.service";
import { MessageFiles } from "./message-files";

/** What a message says, and its files */
export const MessageBody = observer(function MessageBody(props: { workspaceSlug: string; message: TMessage }) {
  const { workspaceSlug, message } = props;
  const { getWorkspaceBySlug } = useWorkspace();
  return (
    <>
      {message.html && (
        <LiteTextEditor
          // The editor only reads its text once
          key={message.edited_at}
          editable={false}
          id={message.id}
          initialValue={message.html}
          workspaceId={getWorkspaceBySlug(workspaceSlug)?.id ?? ""}
          workspaceSlug={workspaceSlug}
          containerClassName="p-0!"
          parentClassName="border-none"
          displayConfig={{ fontSize: "small-font" }}
        />
      )}
      <MessageFiles workspaceSlug={workspaceSlug} channelId={message.channel_id} files={message.files} />
    </>
  );
});
