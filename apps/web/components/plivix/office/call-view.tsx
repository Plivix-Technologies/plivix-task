/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { MicOutline, UserPlusOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { CallControls } from "./call-controls";
import type { TCall, TCallPerson } from "./call";
import { DoorMenu } from "./door-menu";
import { InviteDialog } from "./invite-dialog";
import { Off, PersonAvatar, Picture } from "./parts";
import { useOffice } from "./use-office";

type TileProps = { person: TCallPerson; name: string; isSmall?: boolean };

function Tile({ person, name, isSmall }: TileProps) {
  return (
    <li
      className={cn(
        "relative grid min-h-0 place-items-center overflow-hidden rounded-xl bg-accent-subtle ring-2 ring-transparent transition-shadow",
        isSmall ? "aspect-video w-40 shrink-0" : "size-full",
        person.isSpeaking && "ring-accent-strong"
      )}
    >
      {person.camera ? (
        <Picture track={person.camera} label={`Camera of ${name}`} isMirrored={person.isMe} />
      ) : (
        <span className={cn("rounded-full", !isSmall && "scale-150")}>
          <PersonAvatar id={person.id} size="xl" />
        </span>
      )}
      <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-md bg-black/60 px-2 py-0.5 text-caption-md-medium text-white">
        {person.isMuted && <Off icon={MicOutline} className="size-3 shrink-0" />}
        <span className="truncate">{person.isMe ? "You" : name}</span>
      </span>
      {person.hasWeakConnection && (
        <span className="absolute top-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-caption-sm-medium text-white">
          Weak connection
        </span>
      )}
    </li>
  );
}

const columnsFor = (count: number) => {
  if (count <= 1) return "grid-cols-1";
  // One above the other on a phone
  if (count === 2) return "grid-cols-1 md:grid-cols-2";
  if (count <= 4) return "grid-cols-2";
  return count <= 9 ? "grid-cols-2 md:grid-cols-3" : "grid-cols-3 md:grid-cols-4";
};

/** The room that the person is in: everyone's camera, or the screen that someone shares */
export const CallView = observer(function CallView({ current }: { current: TCall }) {
  const { workspaceSlug, roomId, hasMedia, phase } = current;
  const { me, room: findRoom, roomName, placeName, peopleIn, personName } = useOffice(workspaceSlug);
  const [isInviting, setIsInviting] = useState(false);
  const room = findRoom(roomId);
  const inRoom = peopleIn(roomId);

  const nobody = { isSpeaking: false, isMuted: false, hasWeakConnection: false, sounds: [] };
  // Without a call, the room still shows who is in it
  const people: TCallPerson[] = current.people.length
    ? current.people
    : inRoom.map(({ user_id }) => ({ ...nobody, id: user_id, isMe: user_id === me }));
  const sharing = people.find(({ screen }) => screen);

  const note = !hasMedia
    ? "Calls are not set up on the server yet. Others can see that you are here."
    : { connecting: "Connecting…", reconnecting: "The connection was lost. Connecting again…", on: undefined }[phase];

  return (
    <section aria-label={`In ${placeName(room)}`} className="flex h-full min-h-0 flex-col gap-3 p-3 md:p-4">
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-body-md-semibold text-primary">
            {room?.owner_id === me ? roomName(room) : placeName(room)}
          </h2>
          <p role="status" className="truncate text-caption-md-regular text-tertiary">
            {note ?? (people.length === 1 ? "Only you are here" : `${people.length} people`)}
          </p>
        </div>
        {room && <DoorMenu workspaceSlug={workspaceSlug} room={room} canChange />}
      </header>
      {sharing?.screen ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-black">
            <Picture track={sharing.screen} label={`Screen of ${personName(sharing.id)}`} isWhole />
            <span className="absolute top-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-caption-md-medium text-white">
              {sharing.isMe ? "You are sharing your screen" : `Screen of ${personName(sharing.id)}`}
            </span>
          </div>
          <ul className="horizontal-scrollbar scrollbar-sm flex gap-2 overflow-x-auto p-0.5">
            {people.map((person) => (
              <Tile key={person.id} person={person} name={personName(person.id)} isSmall />
            ))}
          </ul>
        </div>
      ) : (
        <ul className={cn("grid min-h-0 flex-1 auto-rows-fr gap-3 p-0.5", columnsFor(people.length))}>
          {people.map((person) => (
            <Tile key={person.id} person={person} name={personName(person.id)} />
          ))}
        </ul>
      )}
      <footer className="flex justify-center pt-1">
        <CallControls current={current}>
          <button
            type="button"
            aria-label="Call people in"
            title="Call people in"
            onClick={() => setIsInviting(true)}
            className="grid size-11 place-items-center rounded-full bg-layer-3 text-secondary outline-none hover:bg-layer-3-hover focus-visible:ring-2 focus-visible:ring-accent-strong"
          >
            <UserPlusOutline className="size-5" />
          </button>
        </CallControls>
      </footer>
      <InviteDialog
        workspaceSlug={workspaceSlug}
        roomId={roomId}
        inRoom={inRoom.map(({ user_id }) => user_id)}
        isOpen={isInviting}
        onClose={() => setIsInviting(false)}
      />
    </section>
  );
});
