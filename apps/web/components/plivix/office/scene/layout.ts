/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TRoom } from "@/services/office.service";

/** Where a room stands on the floor. x goes right and z to the front, from the back left corner of the floor. */
export type TPlace = { id: string; x: number; z: number; width: number; depth: number };
/** Floor that no room needs, where the plants and the sofa stand */
export type TLounge = { x: number; z: number; width: number };
export type TFloorPlan = { width: number; depth: number; places: TPlace[]; lounges: TLounge[] };

export const OFFICE_WIDTH = 4;
export const ROOM_DEPTH = 3.4;
/** The corridor in front of each row, where the doors are */
export const CORRIDOR = 2;
export const MARGIN = 0.5;

const SHARED_MIN = 5;
const SHARED_MAX = 7;
/** The room for the whole team */
const HALL = { least: 8, most: 12.5, depth: 6 };

type TRoomToPlace = Pick<TRoom, "id" | "owner_id"> & { isHall?: boolean };

/** The hall and the other shared rooms at the back, offices in front of them */
export const planFloor = (rooms: TRoomToPlace[], columns: number): TFloorPlan => {
  const hall = rooms.find(({ isHall }) => isHall);
  const shared = rooms.filter((room) => !room.owner_id && room !== hall);
  const offices = rooms.filter(({ owner_id }) => owner_id);
  const inner = columns * OFFICE_WIDTH;
  const places: TPlace[] = [];
  const lounges: TLounge[] = [];
  let z = MARGIN;

  const addRow = (row: { id: string }[], width: number) => {
    row.forEach(({ id }, index) => places.push({ id, x: MARGIN + index * width, z, width, depth: ROOM_DEPTH }));
    const used = row.length * width;
    if (inner - used >= 2) lounges.push({ x: MARGIN + used, z, width: inner - used });
    z += ROOM_DEPTH + CORRIDOR;
  };
  if (hall) {
    // Rooms next to the hall are as deep as it is, so that all doors are at the same corridor
    const next = shared.splice(0, Math.floor(Math.max(0, inner - HALL.least) / SHARED_MIN));
    const width = Math.min(HALL.most, inner - next.length * SHARED_MIN);
    const wide = next.length ? Math.min(SHARED_MAX, (inner - width) / next.length) : 0;
    places.push({ id: hall.id, x: MARGIN, z, width, depth: HALL.depth });
    next.forEach(({ id }, index) =>
      places.push({ id, x: MARGIN + width + index * wide, z, width: wide, depth: HALL.depth })
    );
    const used = width + next.length * wide;
    if (inner - used >= 2) lounges.push({ x: MARGIN + used, z, width: inner - used });
    z += HALL.depth + CORRIDOR;
  }
  const perRow = Math.max(1, Math.floor(inner / SHARED_MIN));
  for (let index = 0; index < shared.length; index += perRow) {
    const row = shared.slice(index, index + perRow);
    addRow(row, Math.min(SHARED_MAX, inner / row.length));
  }
  for (let index = 0; index < offices.length; index += columns)
    addRow(offices.slice(index, index + columns), OFFICE_WIDTH);

  return { width: inner + 2 * MARGIN, depth: Math.max(z - 0.7, ROOM_DEPTH), places, lounges };
};
