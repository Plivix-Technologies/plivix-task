/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TRoom } from "@/services/office.service";
import { useCall } from "./call";
import type { useOffice } from "./use-office";

/** What a person can do with a room now, and how to say what goes on in it */
export const useRoomState = ({ office, me, peopleIn, placeName, room: findRoom }: ReturnType<typeof useOffice>) => {
  const { call: current, knock } = useCall();

  return (room: TRoom) => {
    const isHere = current?.roomId === room.id;
    const isMine = !!me && room.owner_id === me;
    const inRoom = peopleIn(room.id);
    const owner = office?.people.find(({ user_id }) => user_id === room.owner_id);
    // Who has the app open and is in no other room sits in their own office
    const isOwnerAtDesk = !!owner && (!owner.room_id || owner.room_id === room.id);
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
      if (!isOwnerAtDesk) return `In ${placeName(findRoom(owner.room_id))}`;
      return isMine ? "Your desk" : "At their desk";
    };

    return {
      isHere,
      isMine,
      isOwnerAtDesk,
      isKnocking,
      isEmpty,
      mustKnock,
      isShut,
      /** Without the owner of an office */
      visitors: inRoom.map(({ user_id }) => user_id).filter((id) => id !== room.owner_id),
      count: inRoom.length,
      status: status(),
    };
  };
};
