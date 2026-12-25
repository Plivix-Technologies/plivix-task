/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { API_BASE_URL } from "@plane/constants";
import { APIService } from "@/services/api.service";

export type TRoomKind = "office" | "team" | "meeting";
/** Whether others walk in, knock first, or stay out */
export type TRoomAccess = "open" | "knock" | "closed";

export type TRoom = {
  id: string;
  kind: TRoomKind;
  /** Empty for an office, which has the name of its owner */
  name: string;
  owner_id: string | null;
  access: TRoomAccess;
  created_by: string | null;
};
export type TRoomData = Partial<Pick<TRoom, "name" | "access">> & { kind?: "team" | "meeting" };

/** Someone who knocks (`to_id` is empty), or who calls someone in */
export type TRoomRequest = {
  id: string;
  room_id: string;
  from_id: string;
  to_id: string | null;
  status: "waiting" | "accepted" | "declined";
};

export type TSoonMeeting = { id: string; title: string; room_id: string | null; starts_at: string; ends_at: string };

export type TOffice = {
  rooms: TRoom[];
  /** Who has the app open, and in which room they are */
  people: { user_id: string; room_id: string | null; joined_at: string | null }[];
  requests: TRoomRequest[];
  /** The person's meetings that are on, or start in a few minutes */
  meetings: TSoonMeeting[];
  /** False while the server has no media server: rooms work, but nobody hears each other */
  has_calls: boolean;
};

export type TJoin = {
  /** Set when the person has to wait for an answer */
  request: TRoomRequest | null;
  call: { url: string; token: string } | null;
};

export type TMeetingRepeat = "" | "day" | "weekday" | "week" | "month";
export type TMeeting = {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  room_id: string | null;
  people_ids: string[];
  notes: string;
  repeat: TMeetingRepeat;
  created_by: string | null;
  /** When a meeting that repeats comes back in the time that was asked for */
  later: string[];
};
export type TMeetingData = Partial<
  Pick<TMeeting, "title" | "starts_at" | "ends_at" | "room_id" | "people_ids" | "notes" | "repeat">
> & {
  time_zone?: string;
  /** The notes as they were before the change, so that nobody writes over someone else */
  notes_before?: string;
};

class OfficeService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  private async send<T>(request: Promise<{ data: T }>): Promise<T> {
    try {
      return (await request).data;
    } catch (error) {
      throw (error as { response?: { data?: unknown } })?.response?.data ?? error;
    }
  }

  private url = (slug: string, path = "") => `/api/workspaces/${slug}/office/${path}`;

  /** Says that the person is there, and in the call of which room this page is */
  office = (slug: string, roomId: string | null) => this.send<TOffice>(this.post(this.url(slug), { room_id: roomId }));

  createRoom = (slug: string, data: TRoomData) => this.send<{ id: string }>(this.post(this.url(slug, "rooms/"), data));

  updateRoom = (slug: string, id: string, data: TRoomData) =>
    this.send<{ id: string }>(this.patch(this.url(slug, `rooms/${id}/`), data));

  removeRoom = (slug: string, id: string) => this.send<void>(this.delete(this.url(slug, `rooms/${id}/`)));

  join = (slug: string, id: string) => this.send<TJoin>(this.post(this.url(slug, `rooms/${id}/join/`)));

  /** Also arrives when the page is closing */
  leave = (slug: string, roomId: string) =>
    fetch(`${this.baseURL}${this.url(slug, "leave/")}`, {
      method: "POST",
      keepalive: true,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room_id: roomId }),
    });

  invite = (slug: string, id: string, userIds: string[]) =>
    this.send<void>(this.post(this.url(slug, `rooms/${id}/invite/`), { user_ids: userIds }));

  answer = (slug: string, id: string, accept: boolean) =>
    this.send<TRoomRequest>(this.post(this.url(slug, `requests/${id}/`), { accept }));

  stopAsking = (slug: string, id: string) => this.send<void>(this.delete(this.url(slug, `requests/${id}/`)));

  meetings = (slug: string, start: Date, end: Date) =>
    this.send<TMeeting[]>(
      this.get(this.url(slug, "meetings/"), { params: { start: start.toISOString(), end: end.toISOString() } })
    );

  createMeeting = (slug: string, data: TMeetingData) =>
    this.send<TMeeting>(this.post(this.url(slug, "meetings/"), data));

  updateMeeting = (slug: string, id: string, data: TMeetingData) =>
    this.send<TMeeting>(this.patch(this.url(slug, `meetings/${id}/`), data));

  removeMeeting = (slug: string, id: string) => this.send<void>(this.delete(this.url(slug, `meetings/${id}/`)));
}

export const officeService = new OfficeService();
