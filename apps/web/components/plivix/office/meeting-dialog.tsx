/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { addMinutes, format, startOfHour } from "date-fns";
import { sortBy } from "lodash-es";
import { observer } from "mobx-react";
import { useUser } from "@/hooks/store/user";
import { officeService } from "@/services/office.service";
import type { TMeeting, TMeetingRepeat } from "@/services/office.service";
import { Choice } from "../automations/choice";
import { FormDialog } from "../form-dialog";
import { PeopleField, TEXT_FIELD } from "../people-field";
import { REPEATS } from "./use-meetings";
import { useOffice } from "./use-office";

const LENGTHS = [15, 30, 45, 60, 90, 120, 180];
const lengthName = (minutes: number) =>
  minutes < 60 ? `${minutes} minutes` : minutes === 60 ? "1 hour" : `${Number((minutes / 60).toFixed(2))} hours`;
const NO_ROOM = "none";

type Props = {
  workspaceSlug: string;
  /** Empty for a new meeting */
  meeting?: TMeeting;
  isOpen: boolean;
  onClose: () => void;
  onSaved: (meeting: TMeeting) => void;
};

export const MeetingDialog = observer(function MeetingDialog(props: Props) {
  const { workspaceSlug, meeting, isOpen, onClose, onSaved } = props;
  const { data: me } = useUser();
  const { office } = useOffice(workspaceSlug);
  const rooms = (office?.rooms ?? []).filter(({ owner_id }) => !owner_id);
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [minutes, setMinutes] = useState(30);
  const [roomId, setRoomId] = useState(NO_ROOM);
  const [repeat, setRepeat] = useState<TMeetingRepeat>("");
  const [peopleIds, setPeopleIds] = useState<string[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    // A new meeting starts at the next full hour
    const start = meeting ? new Date(meeting.starts_at) : addMinutes(startOfHour(new Date()), 60);
    setTitle(meeting?.title ?? "");
    setDay(format(start, "yyyy-MM-dd"));
    setTime(format(start, "HH:mm"));
    setMinutes(meeting ? Math.round((new Date(meeting.ends_at).getTime() - start.getTime()) / 60_000) : 30);
    setRoomId(meeting ? (meeting.room_id ?? NO_ROOM) : (rooms[0]?.id ?? NO_ROOM));
    setRepeat(meeting?.repeat ?? "");
    setPeopleIds(meeting?.people_ids ?? []);
    // oxlint-disable-next-line react/exhaustive-deps -- a list that is loaded again must not undo what is typed
  }, [isOpen]);

  const start = new Date(`${day}T${time}`);
  const isComplete = !!title.trim() && !Number.isNaN(start.getTime());
  const lengths = LENGTHS.includes(minutes) ? LENGTHS : sortBy([...LENGTHS, minutes]);

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={meeting ? "Edit meeting" : "Plan a meeting"}
      submitLabel={meeting ? "Save" : "Plan"}
      canSubmit={isComplete}
      onSubmit={async () => {
        const data = {
          title: title.trim(),
          starts_at: start.toISOString(),
          ends_at: addMinutes(start, minutes).toISOString(),
          room_id: roomId === NO_ROOM ? null : roomId,
          people_ids: peopleIds,
          repeat,
          time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
        onSaved(
          meeting
            ? await officeService.updateMeeting(workspaceSlug, meeting.id, data)
            : await officeService.createMeeting(workspaceSlug, data)
        );
      }}
    >
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Title
        <input
          value={title}
          maxLength={255}
          placeholder="e.g. Weekly planning"
          onChange={(event) => setTitle(event.target.value)}
          className={TEXT_FIELD}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-body-xs-medium text-secondary">
          Day
          <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={TEXT_FIELD} />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-body-xs-medium text-secondary">
          Start
          <input type="time" value={time} onChange={(event) => setTime(event.target.value)} className={TEXT_FIELD} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-1.5 text-body-xs-medium text-secondary">
          <span aria-hidden="true">Length</span>
          <Choice
            label="Length"
            options={lengths.map((length) => ({ id: String(length), name: lengthName(length) }))}
            value={String(minutes)}
            onChange={(id) => setMinutes(Number(id))}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 text-body-xs-medium text-secondary">
          <span aria-hidden="true">Repeat</span>
          <Choice
            label="Repeat"
            options={REPEATS.map(({ id, name }) => ({ id: id || "never", name }))}
            value={repeat || "never"}
            onChange={(id) => setRepeat(REPEATS.find((option) => option.id === id)?.id ?? "")}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        <span aria-hidden="true">Room</span>
        <Choice
          label="Room"
          options={[...rooms.map(({ id, name }) => ({ id, name })), { id: NO_ROOM, name: "No room" }]}
          value={roomId}
          onChange={setRoomId}
        />
      </div>
      <PeopleField label="People" value={peopleIds} onChange={setPeopleIds} exclude={me?.id ? [me.id] : []} />
    </FormDialog>
  );
});
