/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@makeplane/propel/components/button";
import { VideoOutline, VolumeMaxOutline } from "@makeplane/propel/icons";
import { useAppRouter } from "@/hooks/use-app-router";
import { chatService } from "@/services/chat.service";
import type { TRoom } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { DoorMenu } from "./door-menu";
import { PersonAvatar } from "./parts";
import { RoomOptions } from "./room-options";
import { useOffice } from "./use-office";
import { useRoomState } from "./use-room";

const SHOWN = 4;

type Props = {
  workspaceSlug: string;
  /** Empty while no room is chosen */
  room?: TRoom;
  onChoose: (id: string | undefined) => void;
  onEdit: (room: TRoom) => void;
  onDelete: (room: TRoom) => void;
};

/** The bar at the bottom of the floor: what the chosen room is, and the way in. Knocks and messages come up at the right. */
export const FloorDock = observer(function FloorDock({ workspaceSlug, room, onChoose, onEdit, onDelete }: Props) {
  const router = useAppRouter();
  const isFloorAsked = useSearchParams().has("floor");
  const data = useOffice(workspaceSlug);
  const { office, me, enter, roomName, canManage } = data;
  const stateOf = useRoomState(data);
  const [isBusy, setIsBusy] = useState(false);
  const mine = office?.rooms.find(({ owner_id }) => !!me && owner_id === me);
  const shown = room ?? mine;
  if (!shown) return null;

  const { isHere, isOwnerAtDesk, isMine, isShut, isKnocking, mustKnock, visitors, status } = stateOf(shown);
  const online = office?.people.length ?? 0;
  const inside = [...(shown.owner_id ? [shown.owner_id] : []), ...visitors];
  const RoomIcon = shown.kind === "meeting" ? VideoOutline : VolumeMaxOutline;

  const run = async (action: () => Promise<unknown>) => {
    setIsBusy(true);
    try {
      await action();
    } catch (error) {
      showFailure(error);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="pointer-events-none sticky bottom-3 z-1 -mt-[76px] flex h-16 items-end justify-center px-3 md:justify-start">
      <section
        aria-label={room ? roomName(room) : "Your office"}
        className="pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-2xl border border-subtle bg-surface-1 py-2.5 pr-2.5 pl-3 shadow-raised-300"
      >
        {inside.length ? (
          <span className="flex shrink-0 -space-x-2">
            {inside.slice(0, SHOWN).map((id) => (
              <span key={id} className={id === shown.owner_id && !isOwnerAtDesk ? "opacity-50 grayscale" : undefined}>
                <PersonAvatar id={id} size="xl" />
              </span>
            ))}
          </span>
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-primary">
            <RoomIcon className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-body-xs-semibold text-primary">{roomName(shown)}</h2>
          <p role="status" className="truncate text-caption-md-regular text-tertiary">
            {room ? status : online > 1 ? `${online} people are online` : "Only you are online"}
          </p>
        </div>
        {(!isShut || shown.access !== "knock") && (
          <span className="hidden shrink-0 sm:flex">
            <DoorMenu workspaceSlug={workspaceSlug} room={shown} canChange={false} />
          </span>
        )}
        {!shown.owner_id && canManage(shown) && (
          <RoomOptions
            name={shown.name}
            side="top"
            onEdit={() => onEdit(shown)}
            onDelete={() => {
              onChoose(undefined);
              onDelete(shown);
            }}
          />
        )}
        {shown.owner_id && !isMine && (
          <Button
            variant="secondary"
            size="md"
            stretch="auto"
            label="Message"
            disabled={isBusy}
            onClick={() =>
              run(async () => {
                const { id } = await chatService.openDirect(workspaceSlug, [shown.owner_id!]);
                router.push(`/${workspaceSlug}/chat/${id}/`);
              })
            }
          />
        )}
        {!isShut && (
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            label={isHere ? "Open" : isKnocking ? "Knocking…" : mustKnock ? "Knock" : "Go in"}
            disabled={isBusy || isKnocking}
            onClick={() =>
              run(async () => {
                if ((await enter(shown)) && isFloorAsked) router.push(`/${workspaceSlug}/office/`);
              })
            }
          />
        )}
      </section>
    </div>
  );
});
