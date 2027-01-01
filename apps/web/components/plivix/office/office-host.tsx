/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { format } from "date-fns";
import { observer } from "mobx-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Button } from "@makeplane/propel/components/button";
import { setToast } from "@plane/blocks/toast";
import { useAppRouter } from "@/hooks/use-app-router";
import { officeService } from "@/services/office.service";
import type { TRoom, TRoomRequest, TSoonMeeting } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { call, useCall } from "./call";
import { CallControls } from "./call-controls";
import { PersonAvatar, Sound } from "./parts";
import { allowSound, playOnce, repeatSound } from "./sound";
import { useIsRoomShown } from "./use-is-room-shown";
import { useOffice } from "./use-office";

/** How often a knock is heard while nobody answers */
const TIMES = 6;

const CARD = "pointer-events-auto w-full rounded-xl border border-subtle bg-surface-1 p-3 shadow-overlay-200";

function Card({ who, title, about, children }: { who?: string; title: string; about: string; children: ReactNode }) {
  return (
    <div role="alertdialog" aria-label={title} className={CARD}>
      <div className="flex items-center gap-3">
        {who && <PersonAvatar id={who} size="lg" />}
        <div className="min-w-0">
          <p className="truncate text-body-xs-semibold text-primary">{title}</p>
          <p className="truncate text-caption-md-regular text-tertiary">{about}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">{children}</div>
    </div>
  );
}

/**
 * Lives next to every page of the workspace. It says that the person is there, plays the voices of the call, and shows
 * who knocks or calls, the meeting that starts, and a small bar of the call on other pages than the office.
 */
export const OfficeHost = observer(function OfficeHost() {
  const { workspaceSlug: slug } = useParams();
  const workspaceSlug = slug?.toString() ?? "";
  const isRoomShown = useIsRoomShown(workspaceSlug);
  const router = useAppRouter();
  const { office, me, enter: goIn, refresh, personName, room: findRoom, placeName } = useOffice(workspaceSlug);
  const { call: current, knock } = useCall();
  /** Also shows the room, because the camera can be on */
  const enter = async (room: TRoom) => {
    if (await goIn(room)) router.push(`/${workspaceSlug}/office/`);
  };
  // What the person answered already, until the server has it too
  const [done, setDone] = useState<string[]>([]);

  const requests = (office?.requests ?? []).filter(
    ({ id, from_id, status }) => from_id !== me && status === "waiting" && !done.includes(id)
  );
  const meetings = (office?.meetings ?? []).filter(
    ({ id, room_id }) => !done.includes(id) && !(room_id && room_id === current?.roomId)
  );

  // Tell the server at once that a closed page left the call
  useEffect(() => {
    window.addEventListener("pagehide", call.leave);
    return () => window.removeEventListener("pagehide", call.leave);
  }, []);

  useEffect(allowSound, []);

  // A knock and a call go on for a while, until someone answers
  const knocking = requests.find(({ to_id }) => !to_id)?.id;
  const calling = requests.find(({ to_id }) => to_id)?.id;
  useEffect(() => (knocking ? repeatSound("knock", knocking, TIMES) : undefined), [knocking]);
  useEffect(() => (calling ? repeatSound("ring", calling, TIMES) : undefined), [calling]);
  const soon = meetings.map(({ id }) => id).join(",");
  useEffect(() => (soon ? repeatSound("ring", soon, 1) : undefined), [soon]);

  // The answer to my own knock
  const mine = knock?.workspaceSlug === workspaceSlug ? knock.request : undefined;
  const answer = office && mine ? (office.requests.find(({ id }) => id === mine.id)?.status ?? "gone") : undefined;
  // Who knocks hears it as well
  useEffect(() => {
    if (mine?.id) playOnce("knock");
  }, [mine?.id]);
  const missed = useRef(0);
  useEffect(() => {
    if (!mine || !answer) return;
    // The office on this page can be from just before the knock
    missed.current = answer === "gone" ? missed.current + 1 : 0;
    if (answer === "waiting" || (answer === "gone" && missed.current < 3)) return;
    missed.current = 0;
    const room = findRoom(mine.room_id);
    call.endKnock();
    if (answer === "accepted" && room) void enter(room);
    else
      setToast({
        type: "info",
        title: answer === "declined" ? "Not now" : "No answer",
        message: answer === "declined" ? "They can't talk right now. Send a message instead." : "Try again later.",
      });
    // oxlint-disable-next-line react/exhaustive-deps -- each new look at the office counts
  }, [office, mine?.id]);

  const reply = async (request: TRoomRequest, isYes: boolean) => {
    setDone((ids) => [...ids, request.id]);
    const room = findRoom(request.room_id);
    try {
      if (request.to_id && isYes) {
        if (room) await enter(room);
        return;
      }
      await officeService.answer(workspaceSlug, request.id, isYes);
      // Whoever opens the door is in the room as well
      if (isYes && room) await enter(room);
    } catch (error) {
      showFailure(error);
    }
    void refresh();
  };

  const join = (meeting: TSoonMeeting) => {
    const room = findRoom(meeting.room_id);
    setDone((ids) => [...ids, meeting.id]);
    if (room) void enter(room);
  };

  const inCall = current?.workspaceSlug === workspaceSlug ? current : undefined;
  const isBarShown = !!inCall && !isRoomShown;

  return (
    <>
      {current?.people.flatMap(({ sounds }) => sounds.map((track) => <Sound key={track.sid} track={track} />))}
      <div className="pointer-events-none fixed right-3 bottom-20 left-3 z-[60] flex flex-col items-end gap-2 md:bottom-4 md:left-auto md:w-80">
        {meetings.map((meeting) => (
          <Card
            key={meeting.id}
            title={meeting.title}
            about={`${format(new Date(meeting.starts_at), "p")} · ${placeName(findRoom(meeting.room_id))}`}
          >
            <Button
              variant="secondary"
              size="sm"
              stretch="auto"
              label="Later"
              onClick={() => setDone((ids) => [...ids, meeting.id])}
            />
            {meeting.room_id && (
              <Button variant="primary" size="sm" stretch="auto" label="Join" onClick={() => join(meeting)} />
            )}
          </Card>
        ))}
        {requests.map((request) => (
          <Card
            key={request.id}
            who={request.from_id}
            title={`${personName(request.from_id)} is ${request.to_id ? "calling you" : "knocking"}`}
            about={
              request.to_id
                ? `To ${request.from_id === findRoom(request.room_id)?.owner_id ? "their office" : placeName(findRoom(request.room_id))}`
                : `At the door of ${placeName(findRoom(request.room_id))}`
            }
          >
            <Button
              variant="secondary"
              size="sm"
              stretch="auto"
              label="Not now"
              onClick={() => void reply(request, false)}
            />
            <Button
              variant="primary"
              size="sm"
              stretch="auto"
              label={request.to_id ? "Join" : "Let in"}
              onClick={() => void reply(request, true)}
            />
          </Card>
        ))}
        {mine && (
          <Card
            who={findRoom(mine.room_id)?.owner_id ?? undefined}
            title="Knocking…"
            about={`At the door of ${placeName(findRoom(mine.room_id))}`}
          >
            <Button variant="secondary" size="sm" stretch="auto" label="Cancel" onClick={call.cancelKnock} />
          </Card>
        )}
        {inCall?.isSilenced && (
          <Card title="The sound is off" about="Your browser waits for a click.">
            <Button variant="primary" size="sm" stretch="auto" label="Turn sound on" onClick={call.startSound} />
          </Card>
        )}
        {isBarShown && (
          <section aria-label="Your call" className={`${CARD} flex items-center gap-3`}>
            <Link href={`/${workspaceSlug}/office/`} className="min-w-0 flex-1 outline-none">
              <span className="block truncate text-body-xs-semibold text-primary hover:text-accent-primary">
                {placeName(findRoom(inCall.roomId))}
              </span>
              <span className="block truncate text-caption-md-regular text-tertiary">
                {inCall.people
                  .filter(({ isSpeaking, isMe }) => isSpeaking && !isMe)
                  .map(({ id }) => personName(id))
                  .join(", ") || (inCall.people.length > 1 ? `${inCall.people.length} people` : "Open the room")}
              </span>
            </Link>
            <CallControls current={inCall} isSmall />
          </section>
        )}
      </div>
    </>
  );
});
