/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { addDays, addMinutes, format, isToday, isTomorrow, startOfDay } from "date-fns";
import { groupBy, sortBy } from "lodash-es";
import { observer } from "mobx-react";
import { useRouter, useSearchParams } from "next/navigation";
import { BuildingOutline, RepeatOutline } from "@makeplane/propel/icons";
import { Button } from "@makeplane/propel/components/button";
import { ConfirmDialog } from "@plane/blocks/dialog";
import { Loader } from "@plane/blocks/skeleton";
import { cn } from "@plane/utils";
import { officeService } from "@/services/office.service";
import type { TMeeting } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { SectionPage } from "../section-page";
import { useCall } from "./call";
import { MeetingDialog } from "./meeting-dialog";
import { MeetingWindow } from "./meeting-window";
import { AddButton } from "../phone/add-button";
import { OfficeTabs } from "./office-tabs";
import { PersonAvatar } from "./parts";
import { timesOf, useMeetings } from "./use-meetings";
import type { TOccurrence } from "./use-meetings";
import { useOffice } from "./use-office";
import { EmptyArt } from "../motion/empty-art";

const DAYS = 30;
const SHOWN = 5;
/** The door is open for the people of a meeting from this long before it starts, as on the server */
const SOON = 10;

const dayName = (date: Date) => (isToday(date) ? "Today" : isTomorrow(date) ? "Tomorrow" : format(date, "EEEE d MMMM"));

export const MeetingsPage = observer(function MeetingsPage({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useRouter();
  const openId = useSearchParams().get("meeting");
  const [today] = useState(() => startOfDay(new Date()));
  const [isPast, setIsPast] = useState(false);
  const { occurrences, error, refresh, canChange } = useMeetings(
    workspaceSlug,
    isPast ? addDays(today, -DAYS) : today,
    isPast ? addDays(today, 1) : addDays(today, DAYS)
  );
  const { room: findRoom, roomName, enter } = useOffice(workspaceSlug);
  const { call: current } = useCall();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TMeeting | undefined>();
  const [deleting, setDeleting] = useState<TMeeting | undefined>();
  const [openKey, setOpenKey] = useState<string | undefined>();

  const now = new Date();
  const shown = isPast
    ? sortBy(
        occurrences?.filter(({ end }) => end <= now),
        ({ start }) => -start.getTime()
      )
    : occurrences?.filter(({ end }) => end > now);
  const days = Object.entries(groupBy(shown, ({ start }) => startOfDay(start).toISOString()));
  // A notification opens the meeting by its address
  const opened = occurrences?.find(({ key, meeting }) => (openKey ? key === openKey : meeting.id === openId));

  const close = () => {
    setOpenKey(undefined);
    if (openId) router.replace(`/${workspaceSlug}/office/meetings/`);
  };
  const edit = (meeting?: TMeeting) => {
    close();
    setEditing(meeting);
    setIsDialogOpen(true);
  };

  const row = (occurrence: TOccurrence) => {
    const { key, meeting, start, end, isLater } = occurrence;
    const room = findRoom(meeting.room_id);
    const isOn = !isLater && addMinutes(now, SOON) >= start && end > now;
    const people = [...new Set([meeting.created_by, ...meeting.people_ids])].filter((id) => id !== null);
    return (
      <li key={key} className="relative flex items-center gap-4 px-4 py-3 hover:bg-layer-transparent-hover">
        <span
          aria-hidden="true"
          className={cn("h-9 w-1 shrink-0 rounded-full", isOn ? "bg-accent-primary" : "bg-layer-3")}
        />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setOpenKey(key)}
            className="flex max-w-full items-center gap-1.5 text-left text-body-sm-medium text-primary outline-none after:absolute after:inset-0 focus-visible:underline"
          >
            <span className="truncate">{meeting.title}</span>
            {meeting.repeat && <RepeatOutline aria-label="Repeats" className="size-3.5 shrink-0 text-tertiary" />}
          </button>
          <p className="truncate text-caption-md-regular text-tertiary">
            {timesOf(occurrence)}
            {room && ` · ${roomName(room)}`}
          </p>
        </div>
        <div className="hidden items-center gap-1 md:flex">
          {people.slice(0, SHOWN).map((id) => (
            <PersonAvatar key={id} id={id} size="sm" />
          ))}
          {people.length > SHOWN && (
            <span className="text-caption-md-medium text-tertiary">+{people.length - SHOWN}</span>
          )}
        </div>
        {isOn && room && current?.roomId !== room.id && (
          <div className="relative z-1">
            <Button
              variant="primary"
              size="sm"
              stretch="auto"
              label="Join"
              onClick={async () => {
                if (await enter(room)) router.push(`/${workspaceSlug}/office/`);
              }}
            />
          </div>
        )}
      </li>
    );
  };

  return (
    <SectionPage
      icon={<BuildingOutline className="size-4 text-tertiary" />}
      title="Office"
      actions={
        <>
          <OfficeTabs workspaceSlug={workspaceSlug} active="meetings" />
          <AddButton label="Meeting" name="New meeting" onClick={() => edit()} />
        </>
      }
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-4 md:p-8">
        <div className="flex gap-1">
          {[false, true].map((past) => (
            <button
              key={String(past)}
              type="button"
              aria-pressed={isPast === past}
              onClick={() => setIsPast(past)}
              className={cn(
                "rounded-full border px-3 py-1 text-caption-md-medium",
                isPast === past
                  ? "border-accent-strong bg-accent-subtle text-accent-primary"
                  : "border-subtle text-tertiary hover:border-strong"
              )}
            >
              {past ? "Past 30 days" : "Coming up"}
            </button>
          ))}
        </div>
        {!!error && !occurrences && (
          <p role="alert" className="text-body-xs-regular text-secondary">
            The meetings could not be loaded.{" "}
            <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
              Try again
            </button>
          </p>
        )}
        {!occurrences && !error && (
          <Loader className="flex flex-col gap-2">
            <Loader.Item height="60px" />
            <Loader.Item height="60px" />
          </Loader>
        )}
        {shown?.length === 0 &&
          (isPast ? (
            <div className="flex flex-col items-center gap-3 py-10 text-body-xs-regular text-tertiary">
              <EmptyArt art="recent" />
              No meetings in the past 30 days.
            </div>
          ) : (
            <button
              type="button"
              onClick={() => edit()}
              className="flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-strong px-4 py-10 text-center hover:bg-layer-transparent-hover"
            >
              <EmptyArt art="calendar" />
              <span className="mt-2 text-body-xs-medium text-primary">Plan a meeting</span>
              <span className="text-caption-md-regular text-tertiary">
                Everyone in it gets a message, and another one ten minutes before it starts.
              </span>
            </button>
          ))}
        {days.map(([day, items]) => (
          <section key={day} aria-label={dayName(new Date(day))} className="flex flex-col gap-2">
            <h2 className="text-caption-md-semibold text-secondary">{dayName(new Date(day))}</h2>
            <ul className="divide-y divide-subtle rounded-lg border border-subtle bg-surface-1">{items.map(row)}</ul>
          </section>
        ))}
      </div>
      {opened && (
        <MeetingWindow
          key={opened.key}
          workspaceSlug={workspaceSlug}
          occurrence={opened}
          canChange={canChange(opened.meeting)}
          onClose={close}
          onEdit={() => edit(opened.meeting)}
          onDelete={() => {
            setDeleting(opened.meeting);
            close();
          }}
          onSaved={() => void refresh()}
        />
      )}
      <MeetingDialog
        workspaceSlug={workspaceSlug}
        meeting={editing}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSaved={() => void refresh()}
      />
      <ConfirmDialog
        isOpen={!!deleting}
        handleClose={() => setDeleting(undefined)}
        handleSubmit={async () => {
          const meeting = deleting;
          setDeleting(undefined);
          try {
            if (meeting) await officeService.removeMeeting(workspaceSlug, meeting.id);
          } catch (error_) {
            showFailure(error_);
          }
          void refresh();
        }}
        isSubmitting={false}
        primaryButtonText={{ default: "Delete meeting" }}
        title="Delete meeting"
        content={`"${deleting?.title ?? ""}" and its notes will be deleted for everyone in it.${deleting?.repeat ? " It will not come back either." : ""}`}
      />
    </SectionPage>
  );
});
