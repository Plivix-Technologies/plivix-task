/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { setToast } from "@plane/blocks/toast";
import { useMember } from "@/hooks/store/use-member";
import { chatService } from "@/services/chat.service";
import type { TChannel, TMessage } from "@/services/chat.service";
import { FormDialog } from "../form-dialog";
import { TEXT_FIELD } from "../people-field";
import { ChannelIcon } from "./channel-icon";
import { messageUrl, useChannelName, useChannels } from "./use-chat";

type Props = { workspaceSlug: string; message: TMessage | undefined; onClose: () => void };

const escape = (text: string) => {
  const element = document.createElement("p");
  element.textContent = text;
  return element.innerHTML;
};

/** Sends a message on to another channel, as a quote with a link to where it was written */
export const ForwardDialog = observer(function ForwardDialog({ workspaceSlug, message, onClose }: Props) {
  const { channels, mutate } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const { getUserDetails } = useMember();
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [target, setTarget] = useState<TChannel | undefined>();

  useEffect(() => {
    if (!message) return;
    setSearch("");
    setNote("");
    setTarget(undefined);
  }, [message]);

  const found = (channels ?? []).filter(
    (channel) => channel.is_member && nameOf(channel).toLowerCase().includes(search.trim().toLowerCase())
  );

  const quoteOf = (from: TMessage) => {
    const { body } = new DOMParser().parseFromString(from.html, "text/html");
    // The people in it were told once already
    body.querySelectorAll("mention-component").forEach((mention) => {
      const id = mention.getAttribute("entity_identifier") ?? "";
      mention.replaceWith(`@${getUserDetails(id)?.display_name ?? "someone"}`);
    });
    const author = getUserDetails(from.created_by ?? "")?.display_name ?? "Someone who left";
    const link = `${window.location.origin}${messageUrl(workspaceSlug, from)}`;
    const files = from.files.map(({ name }) => name).join(", ");
    return [
      note.trim() && `<p>${escape(note.trim())}</p>`,
      `<blockquote>${body.innerHTML}${files && `<p>${escape(files)}</p>`}</blockquote>`,
      `<p><a href="${link}" target="_blank" rel="noopener noreferrer">Message from ${escape(author)}</a></p>`,
    ]
      .filter(Boolean)
      .join("");
  };

  return (
    <FormDialog
      isOpen={!!message}
      onClose={onClose}
      title="Forward message"
      submitLabel="Forward"
      canSubmit={!!target}
      onSubmit={async () => {
        if (!message || !target) return;
        await chatService.createMessage(workspaceSlug, target.id, { html: quoteOf(message) });
        await mutate();
        setToast({ type: "success", title: `Sent to ${target.is_direct ? "" : "#"}${nameOf(target)}` });
      }}
    >
      <fieldset className="flex flex-col">
        <legend className="mb-1.5 text-body-xs-medium text-secondary">To</legend>
        <input
          aria-label="Search channels and people"
          value={search}
          placeholder="Search channels and people"
          onChange={(event) => setSearch(event.target.value)}
          className={TEXT_FIELD}
        />
        <div className="vertical-scrollbar mt-1.5 scrollbar-sm max-h-48 overflow-y-auto rounded-md border border-subtle p-1">
          {found.map((channel) => (
            <label
              key={channel.id}
              className="flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-body-xs-regular text-primary hover:bg-layer-transparent-hover"
            >
              <input
                type="radio"
                name="forward-to"
                className="accent-[var(--brand-default)]"
                checked={target?.id === channel.id}
                onChange={() => setTarget(channel)}
              />
              <ChannelIcon channel={channel} />
              <span className="truncate">{nameOf(channel)}</span>
            </label>
          ))}
          {!found.length && <p className="px-2 py-1.5 text-body-xs-regular text-tertiary">Nothing found.</p>}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Add a note (optional)
        <input value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} className={TEXT_FIELD} />
      </label>
    </FormDialog>
  );
});
