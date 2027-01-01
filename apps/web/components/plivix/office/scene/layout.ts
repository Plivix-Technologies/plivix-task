/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { TRoom } from "@/services/office.service";

/** Where a room stands on the floor. x goes right and z to the front, from the back left corner of the floor. */
export type TPlace = { id: string; x: number; z: number; width: number; depth: number };
/** Floor that no room needs, where the plants and the sofa stand */
export type TLounge = { x: number; z: number; width: number };
/** The part of the floor where the offices of a team are */
export type TZone = TPlace;
export type TFloorPlan = { width: number; depth: number; places: TPlace[]; lounges: TLounge[]; zones: TZone[] };

/** What an office looks like: each team works in another way */
export type TOfficeStyle = "classic" | "development" | "creative" | "sales" | "executive";

export const OFFICE_WIDTH = 4;
export const ROOM_DEPTH = 3.4;
/** The corridor in front of each row, where the doors are */
export const CORRIDOR = 2;
export const MARGIN = 0.5;

/** Behind the offices of a team, for its name */
export const TEAM_SIGN = 1.3;
const TEAM_GAP = 0.8;
/** The offices of those who lead are bigger */
const EXECUTIVE = { width: 6, depth: 4.2 };
const SHARED_MIN = 5;
const SHARED_MAX = 7;
/** The room for the whole team */
const HALL = { least: 8, most: 12.5, depth: 6 };

type TRoomToPlace = Pick<TRoom, "id" | "owner_id"> & { isHall?: boolean; team?: string; style?: TOfficeStyle };

/** The hall and the other shared rooms at the back, offices in front of them. Each team has its offices together. */
export const planFloor = (rooms: TRoomToPlace[], columns: number): TFloorPlan => {
  const hall = rooms.find(({ isHall }) => isHall);
  const shared = rooms.filter((room) => !room.owner_id && room !== hall);
  const offices = rooms.filter(({ owner_id }) => owner_id);
  const inner = columns * OFFICE_WIDTH;
  const places: TPlace[] = [];
  const lounges: TLounge[] = [];
  const zones: TZone[] = [];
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
  const teams = [...new Set(offices.map(({ team }) => team))].filter((team) => team !== undefined);
  if (!teams.length)
    for (let index = 0; index < offices.length; index += columns)
      addRow(offices.slice(index, index + columns), OFFICE_WIDTH);

  // Teams stand next to each other for as long as they fit, else they start a new row
  let x = 0;
  let deepest = 0;
  const closeRow = () => {
    if (inner - x >= 2) lounges.push({ x: MARGIN + x, z: z + TEAM_SIGN, width: inner - x });
    z += deepest;
    x = 0;
    deepest = 0;
  };
  teams.forEach((team) => {
    const own = offices.filter((room) => room.team === team);
    const office = own[0]?.style === "executive" ? EXECUTIVE : { width: OFFICE_WIDTH, depth: ROOM_DEPTH };
    const across = Math.min(Math.floor(inner / office.width), own.length);
    const width = across * office.width;
    if (x && x + width > inner) closeRow();
    const rows = Math.ceil(own.length / across);
    own.forEach(({ id }, index) =>
      places.push({
        id,
        x: MARGIN + x + (index % across) * office.width,
        z: z + TEAM_SIGN + Math.floor(index / across) * (office.depth + CORRIDOR),
        ...office,
      })
    );
    const left = rows * across - own.length;
    if (left) {
      const lastRow = z + TEAM_SIGN + (rows - 1) * (office.depth + CORRIDOR);
      lounges.push({ x: MARGIN + x + (across - left) * office.width, z: lastRow, width: left * office.width });
    }
    const depth = TEAM_SIGN + rows * (office.depth + CORRIDOR);
    zones.push({ id: team, x: MARGIN + x, z, width, depth: depth - 1 });
    x += width + TEAM_GAP;
    deepest = Math.max(deepest, depth);
  });
  if (teams.length) closeRow();

  return { width: inner + 2 * MARGIN, depth: Math.max(z - 1, ROOM_DEPTH), places, lounges, zones };
};
