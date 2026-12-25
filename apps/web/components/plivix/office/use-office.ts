/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import useSWR from "swr";
import { EUserPermissions, EUserPermissionsLevel } from "@plane/constants";
import { useMember } from "@/hooks/store/use-member";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { officeService } from "@/services/office.service";
import type { TOffice, TRoom } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { call } from "./call";

/** Often enough for a knock. This is also how others know that the person is there, so a hidden page goes on. */
const EVERY = 5_000;

const placeIn = (workspaceSlug: string) => {
  const current = call.get().call;
  return current?.workspaceSlug === workspaceSlug ? current.roomId : null;
};

/** The rooms of the workspace and who is in them. Use it in a component wrapped in `observer`. */
export const useOffice = (workspaceSlug: string) => {
  const { data: me } = useUser();
  const { getUserDetails } = useMember();
  const { allowPermissions } = useUserPermissions();
  const isMember = allowPermissions(
    [EUserPermissions.ADMIN, EUserPermissions.MEMBER],
    EUserPermissionsLevel.WORKSPACE,
    workspaceSlug
  );
  const isAdmin = allowPermissions([EUserPermissions.ADMIN], EUserPermissionsLevel.WORKSPACE, workspaceSlug);
  const { data, error, mutate } = useSWR<TOffice>(
    workspaceSlug && isMember ? `PLIVIX_OFFICE_${workspaceSlug}` : null,
    () => officeService.office(workspaceSlug, placeIn(workspaceSlug)),
    { refreshInterval: EVERY, refreshWhenHidden: true, dedupingInterval: 1_000 }
  );

  const personName = (id: string | null) => getUserDetails(id ?? "")?.display_name ?? "Someone";
  const refresh = () => mutate();

  return {
    office: data,
    error: error as unknown,
    refresh,
    me: me?.id,
    personName,
    room: (id: string | null | undefined) => data?.rooms.find((room) => room.id === id),
    roomName: (room: TRoom | undefined) =>
      !room
        ? "a room"
        : room.owner_id
          ? room.owner_id === me?.id
            ? "My office"
            : personName(room.owner_id)
          : room.name,
    /** The room in a sentence, such as "Sara's office" */
    placeName: (room: TRoom | undefined) =>
      !room
        ? "a room"
        : room.owner_id
          ? room.owner_id === me?.id
            ? "your office"
            : `${personName(room.owner_id)}'s office`
          : room.name,
    peopleIn: (roomId: string) => (data?.people ?? []).filter(({ room_id }) => room_id === roomId),
    canManage: (room: TRoom) => (room.owner_id ? room.owner_id === me?.id : isAdmin || room.created_by === me?.id),
    /** Goes in, or knocks */
    enter: async (room: Pick<TRoom, "id" | "kind">) => {
      try {
        return await call.enter(workspaceSlug, room);
      } catch (error_) {
        showFailure(error_);
        return false;
      } finally {
        void refresh();
      }
    },
  };
};
