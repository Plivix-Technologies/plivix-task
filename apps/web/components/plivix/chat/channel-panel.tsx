/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useDeferredValue, useState } from "react";
import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import Link from "next/link";
import useSWR from "swr";
import { Avatar } from "@makeplane/propel/components/avatar";
import { Button } from "@makeplane/propel/components/button";
import { calculateTimeAgo, convertBytesToSize, getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useUser } from "@/hooks/store/user";
import { chatService } from "@/services/chat.service";
import type { TChannel, TMessage } from "@/services/chat.service";
import { useOffice } from "../office/use-office";
import { TEXT_FIELD } from "../people-field";
import { OnlineDot } from "./channel-icon";
import { FoundMessage } from "./found-message";
import { FileCard } from "./message-files";
import { Panel } from "./panel";
import { chatUrl } from "./use-chat";

export const PANELS = { people: "People", search: "Search", pins: "Pinned messages", files: "Files" } as const;
export type TPanel = keyof typeof PANELS;

const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-body-xs-regular text-tertiary">{children}</p>
);

type Props = { workspaceSlug: string; channel: TChannel; onAddPeople?: () => void };

function Messages({ workspaceSlug, rows, error }: { workspaceSlug: string; rows?: TMessage[]; error?: unknown }) {
  if (error) return <Note>The messages could not be loaded. Check your connection.</Note>;
  return rows?.map((message) => (
    <FoundMessage key={message.id} workspaceSlug={workspaceSlug} message={message} hasChannel={false} />
  ));
}

const People = observer(function People({ workspaceSlug, channel, onAddPeople }: Props) {
  const { getUserDetails } = useMember();
  const { data: me } = useUser();
  const { office } = useOffice(workspaceSlug);
  const online = new Set(office?.people.map(({ user_id }) => user_id));
  const people = orderBy(
    channel.member_ids.flatMap((id) => getUserDetails(id) ?? []),
    [({ id }) => online.has(id), ({ display_name }) => display_name.toLowerCase()],
    ["desc", "asc"]
  );
  return (
    <>
      {onAddPeople && <Button variant="secondary" size="md" stretch="auto" label="Add people" onClick={onAddPeople} />}
      <ul className="flex flex-col gap-1">
        {people.map((person) => (
          <li key={person.id} className="flex items-center gap-3 py-1 text-body-xs-medium text-primary">
            <span className="relative flex">
              <Avatar
                size="lg"
                alt=""
                fallback={person.display_name[0]?.toUpperCase()}
                src={getFileURL(person.avatar_url ?? "")}
              />
              {online.has(person.id) && <OnlineDot />}
            </span>
            <span className="truncate">
              {person.display_name}
              {person.id === me?.id && " (you)"}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
});

function Search({ workspaceSlug, channel }: Props) {
  const [text, setText] = useState("");
  const words = useDeferredValue(text.trim());
  const isLong = words.length > 1;
  const { data, error } = useSWR<TMessage[]>(
    isLong ? ["PLIVIX_CHAT_SEARCH", workspaceSlug, channel.id, words] : null,
    () => chatService.search(workspaceSlug, words, channel.id),
    { keepPreviousData: true }
  );
  return (
    <>
      <input
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the person opened it to write here
        autoFocus
        type="search"
        aria-label="Search in this channel"
        placeholder="Words, or the name of a file"
        value={text}
        onChange={(event) => setText(event.target.value)}
        className={TEXT_FIELD}
      />
      {isLong && <Messages workspaceSlug={workspaceSlug} rows={data} error={error} />}
      {isLong && data?.length === 0 && <Note>Nothing found.</Note>}
    </>
  );
}

function Pins({ workspaceSlug, channel }: Props) {
  const { data, error } = useSWR(["PLIVIX_PINS", workspaceSlug, channel.id], () =>
    chatService.messages(workspaceSlug, channel.id, { pinned: 1 })
  );
  return (
    <>
      <Messages workspaceSlug={workspaceSlug} rows={data?.messages} error={error} />
      {data?.messages.length === 0 && <Note>Pin a message to keep it here for everyone in the channel.</Note>}
    </>
  );
}

const Files = observer(function Files({ workspaceSlug, channel }: Props) {
  const { getUserDetails } = useMember();
  const { data, error } = useSWR(["PLIVIX_CHAT_FILES", workspaceSlug, channel.id], () =>
    chatService.files(workspaceSlug, channel.id)
  );
  if (error) return <Note>The files could not be loaded. Check your connection.</Note>;
  if (data?.length === 0) return <Note>Files that are sent here show in this list.</Note>;
  return (
    <ul className="flex flex-col gap-2">
      {data?.map((file) => (
        <li key={file.id} className="flex flex-col gap-1">
          <a
            href={chatService.fileUrl(workspaceSlug, channel.id, file.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg *:w-full"
          >
            <FileCard
              file={file}
              note={[
                getUserDetails(file.created_by ?? "")?.display_name,
                calculateTimeAgo(file.created_at),
                convertBytesToSize(file.size),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          </a>
          <Link
            href={chatUrl(workspaceSlug, channel.id, file.parent_id ?? file.message_id)}
            className="self-start text-caption-md-medium text-accent-primary hover:underline"
          >
            Show the message
          </Link>
        </li>
      ))}
    </ul>
  );
});

const CONTENT = { people: People, search: Search, pins: Pins, files: Files };

/** People, search, pins or files of a channel */
export function ChannelPanel({ panel, onClose, ...props }: Props & { panel: TPanel; onClose: () => void }) {
  const Content = CONTENT[panel];
  return (
    <Panel title={PANELS[panel]} onClose={onClose}>
      <div className="vertical-scrollbar scrollbar-sm flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
        <Content {...props} />
      </div>
    </Panel>
  );
}
