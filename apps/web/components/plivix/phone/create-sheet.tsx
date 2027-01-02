/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Fragment, useState } from "react";
import type { ReactNode } from "react";
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { ChevronLeftOutline, SearchOutline } from "@makeplane/propel/icons";
import { ChannelIcon } from "../chat/channel-icon";
import { chatUrl, useChannelName, useChannels } from "../chat/use-chat";
import { SpaceAvatar } from "../space-avatar";
import { AppTile } from "./app-tile";
import { BottomSheet } from "./bottom-sheet";
import { usePhoneSheet } from "./phone-state";
import { useCreateActions } from "./use-create-actions";
import type { TCreateAction } from "./use-create-actions";
import { EmptyArt } from "../motion/empty-art";

/** So many actions at the top are about talking */
const TALK = 2;

type LineProps = { picture: ReactNode; name: string; about?: string; onClick: () => void };

const Line = ({ picture, name, about, onClick }: LineProps) => (
  <button
    type="button"
    onClick={onClick}
    className="flex min-h-16 w-full items-center gap-4 rounded-xl px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:bg-layer-transparent-active"
  >
    {picture}
    <span className="flex min-w-0 flex-col">
      <span className="truncate text-[16px] leading-6 text-primary">{name}</span>
      {about && <span className="truncate text-body-sm-regular text-tertiary">{about}</span>}
    </span>
  </button>
);

/** Everything that the plus can make. Searching also finds channels. */
export const CreateSheet = observer(function CreateSheet({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const workspaceSlug = useParams().workspaceSlug?.toString() ?? "";
  const { goTo } = usePhoneSheet();
  const { actions, spaces, dialogs } = useCreateActions(workspaceSlug);
  const { channels } = useChannels(workspaceSlug);
  const nameOf = useChannelName();
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [asking, setAsking] = useState<TCreateAction | undefined>();

  const reset = () => {
    setQuery("");
    setIsSearching(false);
    setAsking(undefined);
  };
  const close = () => {
    onClose();
    reset();
  };
  /** The sheet is a step in the history. What opens a page has to wait until it is gone. */
  const closeThen = (run: () => void) => {
    window.addEventListener("popstate", () => setTimeout(run), { once: true });
    close();
  };
  const choose = (action: TCreateAction) => {
    if (action.href) {
      window.open(action.href, "_blank", "noopener");
      close();
    } else if (action.run) closeThen(action.run);
    else if (spaces.length === 1) closeThen(() => action.runIn?.(spaces[0]?.id ?? ""));
    else {
      setQuery("");
      setAsking(action);
    }
  };

  const text = query.trim().toLowerCase();
  const has = (...words: string[]) => words.some((word) => word.toLowerCase().includes(text));
  const foundActions = actions.filter(({ label, about }) => has(label, about));
  const foundChannels = text ? (channels ?? []).filter((channel) => has(nameOf(channel))).slice(0, 20) : [];
  const foundSpaces = spaces.filter(({ name }) => has(name));
  const isEmpty = asking ? !foundSpaces.length : !foundActions.length && !foundChannels.length;

  return (
    <>
      {dialogs}
      <BottomSheet
        isOpen={isOpen}
        onClose={close}
        title={asking ? `${asking.label} in which space?` : "Create"}
        isTall
        header={
          <div className="flex shrink-0 items-center gap-3 border-b border-subtle px-4 pb-3">
            {asking && (
              <button
                type="button"
                aria-label="Back"
                onClick={() => setAsking(undefined)}
                className="-ml-2 grid size-10 shrink-0 place-items-center text-secondary"
              >
                <ChevronLeftOutline className="size-5" />
              </button>
            )}
            <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-layer-1 px-3.5 text-tertiary focus-within:ring-2 focus-within:ring-accent-strong">
              <SearchOutline className="size-4.5 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onFocus={() => setIsSearching(true)}
                placeholder={asking ? "Search spaces" : "Search channels or actions"}
                aria-label="Search"
                autoComplete="off"
                enterKeyHint="search"
                className="h-full min-w-0 flex-1 bg-transparent text-body-md-regular text-primary outline-none placeholder:text-placeholder"
              />
            </label>
            {isSearching && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setIsSearching(false);
                }}
                className="h-11 shrink-0 text-body-md-medium text-secondary"
              >
                Cancel
              </button>
            )}
          </div>
        }
      >
        <div className="mx-auto flex max-w-lg flex-col pt-2">
          {asking
            ? foundSpaces.map((space) => (
                <Line
                  key={space.id}
                  picture={<SpaceAvatar id={space.id} name={space.name} logo={space.logo_props} size={36} />}
                  name={space.name}
                  onClick={() => closeThen(() => asking.runIn?.(space.id))}
                />
              ))
            : foundActions.map((action, index) => (
                <Fragment key={action.label}>
                  {/* Talking comes first, making follows */}
                  {!text && index === TALK && <hr className="my-2 border-subtle" />}
                  <Line
                    picture={
                      <AppTile color={action.color} size={42}>
                        <span className="plivix-filled-icon">{action.icon}</span>
                      </AppTile>
                    }
                    name={action.label}
                    about={action.about}
                    onClick={() => choose(action)}
                  />
                </Fragment>
              ))}
          {!asking && foundChannels.length > 0 && (
            <h3 className="px-2 pt-3 pb-1 text-body-sm-medium text-tertiary">Chats</h3>
          )}
          {!asking &&
            foundChannels.map((channel) => (
              <Line
                key={channel.id}
                picture={
                  <span className="grid size-11.5 shrink-0 place-items-center rounded-xl bg-layer-1 text-secondary">
                    <ChannelIcon channel={channel} className="size-5" />
                  </span>
                }
                name={nameOf(channel)}
                onClick={() => {
                  goTo(chatUrl(workspaceSlug, channel.id));
                  reset();
                }}
              />
            ))}
          {isEmpty && (
            <div className="flex flex-col items-center gap-3 px-2 py-8 text-body-sm-regular text-tertiary">
              <EmptyArt art="search" />
              Nothing found.
            </div>
          )}
        </div>
      </BottomSheet>
    </>
  );
});
