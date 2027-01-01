/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useSearchParams } from "next/navigation";
import { VideoOutline, VolumeMaxOutline } from "@makeplane/propel/icons";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { cn } from "@plane/utils";
import { useAppRouter } from "@/hooks/use-app-router";
import { officeService } from "@/services/office.service";
import type { TRoom } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { DoorMenu } from "./door-menu";
import { PersonAvatar } from "./parts";
import { RoomDialog } from "./room-dialog";
import { RoomOptions } from "./room-options";
import { useOffice } from "./use-office";
import { useOfficeTeams } from "./use-office-teams";
import { useRoomState } from "./use-room";

// The 3D library is big, so only who looks at the floor loads it
const Floor3D = lazy(() => import("./floor-3d").then((module) => ({ default: module.Floor3D })));

const SHOWN = 6;

type RoomProps = { workspaceSlug: string; room: TRoom; onEdit: () => void; onDelete: () => void };

const RoomCard = observer(function RoomCard({ workspaceSlug, room, onEdit, onDelete }: RoomProps) {
  const office = useOffice(workspaceSlug);
  const { enter, roomName, canManage } = office;
  const router = useAppRouter();
  const isFloorAsked = useSearchParams().has("floor");
  const [isBusy, setIsBusy] = useState(false);
  const { isHere, isOwnerAtDesk, isKnocking, mustKnock, isShut, visitors: people, status } = useRoomState(office)(room);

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
            disabled={isShut || isBusy || isKnocking}
            onClick={async () => {
              setIsBusy(true);
              if ((await enter(room)) && isFloorAsked) router.push(`/${workspaceSlug}/office/`);
              setIsBusy(false);
            }}
            className="flex w-full items-center gap-1.5 text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-accent-strong disabled:cursor-default"
          >
            {room.kind === "meeting" && <VideoOutline className="size-4 shrink-0 text-tertiary" />}
            {room.kind === "team" && <VolumeMaxOutline className="size-4 shrink-0 text-tertiary" />}
            <span className="truncate">{roomName(room)}</span>
            {!isShut && <span className="sr-only">: {isHere ? "open" : mustKnock ? "knock" : "go in"}</span>}
          </button>
        </h3>
        <div className="relative z-1 flex items-center">
          <DoorMenu workspaceSlug={workspaceSlug} room={room} canChange={isHere} />
          {!room.owner_id && canManage(room) && <RoomOptions name={room.name} onEdit={onEdit} onDelete={onDelete} />}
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
        <span className={cn("truncate", isHere && "text-accent-primary")}>{status}</span>
        {!isShut && !isKnocking && (
          <span aria-hidden="true" className="shrink-0 text-caption-md-medium text-accent-primary">
            {isHere ? "Open" : mustKnock ? "Knock" : "Go in"}
          </span>
        )}
      </p>
    </li>
  );
});

function Rooms({ title, color, children }: { title: string; color?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="flex items-center gap-1.5 text-caption-md-semibold text-secondary">
        {color && <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: color }} />}
        {title}
      </h2>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</ul>
    </section>
  );
}

/** All rooms of the office, and who is in them */
export const Floor = observer(function Floor({
  workspaceSlug,
  is3D,
  onNo3D,
}: {
  workspaceSlug: string;
  is3D: boolean;
  /** The browser can't draw in 3D */
  onNo3D: () => void;
}) {
  const { office, me, refresh, personName } = useOffice(workspaceSlug);
  const byTeam = useOfficeTeams(workspaceSlug);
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
  const edit = (room: TRoom) => {
    setEditing(room);
    setIsEditOpen(true);
  };
  const card = (room: TRoom) => (
    <RoomCard
      key={room.id}
      workspaceSlug={workspaceSlug}
      room={room}
      onEdit={() => edit(room)}
      onDelete={() => setDeleting(room)}
    />
  );

  return (
    <>
      {is3D ? (
        <Suspense fallback={<div className="h-full" />}>
          <Floor3D workspaceSlug={workspaceSlug} onEdit={edit} onDelete={setDeleting} onNo3D={onNo3D} />
        </Suspense>
      ) : (
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-6">
          {shared.length > 0 && <Rooms title="Rooms">{shared.map(card)}</Rooms>}
          {byTeam(offices).map((team) => (
            <Rooms key={team.id} title={team.name} color={team.color}>
              {team.offices.map(card)}
            </Rooms>
          ))}
        </div>
      )}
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
    </>
  );
});
