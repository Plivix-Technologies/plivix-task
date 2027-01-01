/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { addDays, format, isToday, startOfDay } from "date-fns";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { usePathname, useSearchParams } from "next/navigation";
import { Button } from "@makeplane/propel/components/button";
import { BuildingOutline, CalendarOutline, VideoOutline, VolumeMaxOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { useAppRouter } from "@/hooks/use-app-router";
import type { TRoom } from "@/services/office.service";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { useCall } from "./call";
import { PersonAvatar } from "./parts";
import { RoomDialog } from "./room-dialog";
import { useMeetings } from "./use-meetings";
import { floorUrl } from "./use-is-room-shown";
import { useOffice } from "./use-office";
import { useOfficeTeams } from "./use-office-teams";

const DAYS = 7;
const MEETINGS = 8;

export const OfficeSidebar = observer(function OfficeSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const isMeetings = usePathname().includes("/office/meetings");
  const meetingId = useSearchParams().get("meeting");
  const { office, refresh, me, peopleIn, roomName, enter } = useOffice(workspaceSlug);
  const byTeam = useOfficeTeams(workspaceSlug);
  const { call: current } = useCall();
  const [today] = useState(() => startOfDay(new Date()));
  const { occurrences } = useMeetings(workspaceSlug, today, addDays(today, DAYS));
  const [isOpen, setIsOpen] = useState(false);
  const url = `/${workspaceSlug}/office`;
  const now = new Date();
  const upcoming = occurrences?.filter(({ end }) => end > now).slice(0, MEETINGS);
  const online = office?.people.map(({ user_id }) => user_id) ?? [];
  const rooms = office?.rooms.filter((room) => !room.owner_id) ?? [];
  const offices = orderBy(
    office?.rooms.filter((room) => !!room.owner_id),
    [(room) => room.owner_id === me, (room) => online.includes(room.owner_id ?? ""), roomName],
    ["desc", "desc", "asc"]
  );

  /** Going in turns on the microphone, so it is a button of its own and not the whole line */
  const goIn = (room: TRoom) =>
    room.access === "open" || room.owner_id === me ? (
      <Button
        variant="ghost"
        size="sm"
        stretch="auto"
        label="Go in"
        onClick={async () => {
          if (await enter(room)) router.push(`${url}/`);
        }}
      />
    ) : undefined;
  const row = (room: TRoom) => (
    <SidebarRow
      key={room.id}
      href={`${url}/`}
      icon={
        room.owner_id ? (
          <span className={cn("relative flex", !online.includes(room.owner_id) && "opacity-50 grayscale")}>
            <PersonAvatar id={room.owner_id} size="xs" />
            {online.includes(room.owner_id) && (
              <span className="border-surface-1 absolute -right-0.5 -bottom-0.5 size-2 rounded-full border bg-success-primary" />
            )}
          </span>
        ) : room.kind === "meeting" ? (
          <VideoOutline className="size-4" />
        ) : (
          <VolumeMaxOutline className="size-4" />
        )
      }
      label={roomName(room)}
      count={peopleIn(room.id).length}
      isUnread={current?.roomId === room.id}
      actions={current?.roomId === room.id ? undefined : goIn(room)}
    />
  );

  return (
    <SectionSidebar title="Office" create={{ label: "New room", onClick: () => setIsOpen(true) }}>
      <RoomDialog
        workspaceSlug={workspaceSlug}
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={() => void refresh()}
      />
      <div className="flex flex-col gap-0.5">
        <SidebarRow
          href={current ? floorUrl(workspaceSlug) : `${url}/`}
          icon={<BuildingOutline className="size-4" />}
          label="All rooms"
          isActive={!isMeetings}
        />
        <SidebarRow
          href={`${url}/meetings/`}
          icon={<CalendarOutline className="size-4" />}
          label="Meetings"
          isActive={isMeetings && !meetingId}
        />
      </div>
      <SidebarGroup id="rooms" title="Rooms">
        {rooms.map(row)}
        {office && !rooms.length && <SidebarNote>No rooms yet</SidebarNote>}
      </SidebarGroup>
      {byTeam(offices).map((team) => (
        <SidebarGroup key={team.id} id={team.id ? `offices_${team.id}` : "offices"} title={team.name}>
          {team.offices.map(row)}
        </SidebarGroup>
      ))}
      <SidebarGroup id="upcoming" title="Next 7 days">
        {upcoming?.map(({ key, meeting, start, isLater }) => (
          <SidebarRow
            key={key}
            href={`${url}/meetings/?meeting=${meeting.id}`}
            icon={<CalendarOutline className="size-4" />}
            label={meeting.title}
            note={format(start, isToday(start) ? "p" : "EEE p")}
            isActive={isMeetings && meetingId === meeting.id && !isLater}
          />
        ))}
        {upcoming?.length === 0 && <SidebarNote>No meetings</SidebarNote>}
      </SidebarGroup>
    </SectionSidebar>
  );
});
