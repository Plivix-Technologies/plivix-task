/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import {
  DeleteOutline,
  EditOutline,
  MoreHorizontalOutline,
  VideoOutline,
  VolumeMaxOutline,
} from "@makeplane/propel/icons";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { cn } from "@plane/utils";
import { officeService } from "@/services/office.service";
import type { TRoom } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { useCall } from "./call";
import { DoorMenu } from "./door-menu";
import { PersonAvatar } from "./parts";
import { RoomDialog } from "./room-dialog";
import { useOffice } from "./use-office";

const SHOWN = 6;

type RoomProps = { workspaceSlug: string; room: TRoom; onEdit: () => void; onDelete: () => void };

const RoomCard = observer(function RoomCard({ workspaceSlug, room, onEdit, onDelete }: RoomProps) {
  const { office, me, enter, peopleIn, roomName, placeName, canManage, room: findRoom } = useOffice(workspaceSlug);
  const { call: current, knock } = useCall();
  const [isBusy, setIsBusy] = useState(false);
  const isHere = current?.roomId === room.id;
  const isMine = !!me && room.owner_id === me;
  const inRoom = peopleIn(room.id);
  const owner = office?.people.find(({ user_id }) => user_id === room.owner_id);
  // Who has the app open and is in no other room sits in their own office
  const isOwnerAtDesk = !!owner && (!owner.room_id || owner.room_id === room.id);
  const people = inRoom.map(({ user_id }) => user_id).filter((id) => id !== room.owner_id);
  const isKnocking = knock?.request.room_id === room.id;
  const isEmpty = !inRoom.length && !isOwnerAtDesk;
  const mustKnock = room.access === "knock" && !isMine && (!!room.owner_id || inRoom.length > 0);
  const isShut = !isMine && !isHere && (room.access === "closed" || (mustKnock && isEmpty));

  const status = () => {
    if (isHere) return "You are here";
    if (isKnocking) return "Knocking…";
    if (inRoom.length) return inRoom.length === 1 ? "1 person in a call" : `${inRoom.length} people in a call`;
    if (!room.owner_id) return "Empty";
    if (!owner) return "Away";
    return isOwnerAtDesk ? "At their desk" : `In ${placeName(findRoom(owner.room_id))}`;
  };

  return (
    <li
      className={cn(
        "relative flex min-h-32 flex-col rounded-lg border bg-surface-1 p-3 transition-shadow",
        isHere ? "border-accent-strong shadow-raised-200" : "border-subtle",
        !isShut && !isHere && "hover:border-strong hover:shadow-raised-100"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="min-w-0 text-body-xs-semibold text-primary">
          <button
            type="button"
            disabled={isShut || isHere || isBusy || isKnocking}
            onClick={async () => {
              setIsBusy(true);
              await enter(room);
              setIsBusy(false);
            }}
            className="flex w-full items-center gap-1.5 text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-accent-strong disabled:cursor-default"
          >
            {room.kind === "meeting" && <VideoOutline className="size-4 shrink-0 text-tertiary" />}
            {room.kind === "team" && <VolumeMaxOutline className="size-4 shrink-0 text-tertiary" />}
            <span className="truncate">{roomName(room)}</span>
            {!isShut && !isHere && <span className="sr-only">: {mustKnock ? "knock" : "go in"}</span>}
          </button>
        </h3>
        <div className="relative z-1 flex items-center">
          <DoorMenu workspaceSlug={workspaceSlug} room={room} canChange={isHere} />
          {!room.owner_id && canManage(room) && (
            <Menu>
              <MenuTrigger
                render={
                  <IconButton
                    variant="ghost"
                    size="xs"
                    icon={<Icon icon={MoreHorizontalOutline} />}
                    aria-label={`Options for ${room.name}`}
                  />
                }
              />
              <MenuContent side="bottom" align="end">
                <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={onEdit} />
                <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={onDelete} />
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
      <div className="flex flex-1 items-center gap-1.5 py-3">
        {room.owner_id && (
          <span className={cn("relative", !isOwnerAtDesk && "opacity-40 grayscale")}>
            <PersonAvatar id={room.owner_id} size="xl" />
            {isOwnerAtDesk && (
              <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-surface-1 p-0.5">
                <span className="block size-2.5 rounded-full bg-success-primary" />
              </span>
            )}
          </span>
        )}
        {people.slice(0, SHOWN).map((id) => (
          <PersonAvatar key={id} id={id} size="xl" />
        ))}
        {people.length > SHOWN && (
          <span className="text-caption-md-medium text-tertiary">+{people.length - SHOWN}</span>
        )}
      </div>
      <p className="flex items-center justify-between gap-2 text-caption-md-regular text-tertiary">
        <span className={cn("truncate", isHere && "text-accent-primary")}>
          {isMine && !isHere && !inRoom.length ? "Your desk" : status()}
        </span>
        {!isShut && !isHere && !isKnocking && (
          <span aria-hidden="true" className="shrink-0 text-caption-md-medium text-accent-primary">
            {mustKnock ? "Knock" : "Go in"}
          </span>
        )}
      </p>
    </li>
  );
});

function Rooms({ title, isNarrow, children }: { title: string; isNarrow: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-caption-md-semibold text-secondary">{title}</h2>
      <ul className={cn("grid grid-cols-1 gap-3", !isNarrow && "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")}>
        {children}
      </ul>
    </section>
  );
}

/** All rooms of the office, and who is in them */
export const Floor = observer(function Floor({
  workspaceSlug,
  isNarrow,
}: {
  workspaceSlug: string;
  isNarrow: boolean;
}) {
  const { office, me, refresh, personName } = useOffice(workspaceSlug);
  const [editing, setEditing] = useState<TRoom | undefined>();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [deleting, setDeleting] = useState<TRoom | undefined>();
  if (!office) return null;

  const isThere = (id: string | null) => office.people.some(({ user_id }) => user_id === id);
  const shared = office.rooms.filter((room) => !room.owner_id);
  // Mine, then who is there, then by name
  const offices = orderBy(
    office.rooms.filter((room) => room.owner_id),
    [
      ({ owner_id }) => owner_id === me,
      ({ owner_id }) => isThere(owner_id),
      ({ owner_id }) => personName(owner_id).toLowerCase(),
    ],
    ["desc", "desc", "asc"]
  );
  const card = (room: TRoom) => (
    <RoomCard
      key={room.id}
      workspaceSlug={workspaceSlug}
      room={room}
      onEdit={() => {
        setEditing(room);
        setIsEditOpen(true);
      }}
      onDelete={() => setDeleting(room)}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      {shared.length > 0 && (
        <Rooms title="Rooms" isNarrow={isNarrow}>
          {shared.map(card)}
        </Rooms>
      )}
      <Rooms title="Offices" isNarrow={isNarrow}>
        {offices.map(card)}
      </Rooms>
      <RoomDialog
        workspaceSlug={workspaceSlug}
        room={editing}
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSaved={() => void refresh()}
      />
      <ConfirmDialog
        isOpen={!!deleting}
        handleClose={() => setDeleting(undefined)}
        handleSubmit={async () => {
          const room = deleting;
          setDeleting(undefined);
          try {
            if (room) await officeService.removeRoom(workspaceSlug, room.id);
          } catch (error) {
            showFailure(error);
          }
          void refresh();
        }}
        isSubmitting={false}
        primaryButtonText={{ default: "Delete room" }}
        title="Delete room"
        content={`"${deleting?.name ?? ""}" will be gone for everyone. Meetings that are planned in it stay, without a room.`}
      />
    </div>
  );
});
