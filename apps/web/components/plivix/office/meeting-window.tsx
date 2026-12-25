/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { format } from "date-fns";
import { observer } from "mobx-react";
import { Button } from "@makeplane/propel/components/button";
import {
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogHeading,
  DialogMain,
  DialogTitle,
} from "@makeplane/propel/components/dialog";
import { officeService } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { PersonAvatar } from "./parts";
import { REPEATS, timesOf } from "./use-meetings";
import type { TOccurrence } from "./use-meetings";
import { useOffice } from "./use-office";

type Props = {
  workspaceSlug: string;
  occurrence: TOccurrence;
  canChange: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSaved: () => void;
};

/** One meeting, with the notes that everyone in it can write */
export const MeetingWindow = observer(function MeetingWindow(props: Props) {
  const { workspaceSlug, occurrence, canChange, onClose, onEdit, onDelete, onSaved } = props;
  const { meeting, start, isLater } = occurrence;
  const { room: findRoom, roomName, personName } = useOffice(workspaceSlug);
  // The notes as they were when the window opened. A list that is loaded again must not undo what is typed.
  const [before, setBefore] = useState(meeting.notes);
  const [notes, setNotes] = useState(meeting.notes);
  const [isSaving, setIsSaving] = useState(false);
  const people = [...new Set([meeting.created_by, ...meeting.people_ids])].filter((id) => id !== null);
  const isChanged = notes !== before;

  const save = async () => {
    setIsSaving(true);
    try {
      const saved = await officeService.updateMeeting(workspaceSlug, meeting.id, { notes, notes_before: before });
      setBefore(saved.notes);
      setNotes(saved.notes);
      onSaved();
    } catch (error) {
      showFailure(error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent size="md">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>{meeting.title}</DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-4">
              <p className="text-body-xs-regular text-secondary">
                {format(start, "EEEE d MMMM")}, {timesOf(occurrence)}
                {meeting.room_id && ` · ${roomName(findRoom(meeting.room_id))}`}
                {meeting.repeat && ` · ${REPEATS.find(({ id }) => id === meeting.repeat)?.name}`}
              </p>
              <ul aria-label="People" className="flex flex-wrap gap-2">
                {people.map((id) => (
                  <li
                    key={id}
                    className="flex items-center gap-1.5 rounded-full border border-subtle py-0.5 pr-2.5 pl-1 text-caption-md-regular text-secondary"
                  >
                    <PersonAvatar id={id} size="xs" />
                    {personName(id)}
                  </li>
                ))}
              </ul>
              {isLater ? (
                <p className="text-caption-md-regular text-tertiary">
                  This one gets its own notes when the one before it is over.
                </p>
              ) : (
                <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
                  Notes
                  <textarea
                    value={notes}
                    maxLength={50_000}
                    rows={8}
                    placeholder="What to talk about, and what you decided"
                    onChange={(event) => setNotes(event.target.value)}
                    className="vertical-scrollbar scrollbar-sm w-full resize-y rounded-md border border-strong bg-surface-1 px-3 py-2 text-body-sm-regular text-primary outline-none placeholder:text-placeholder focus:border-accent-strong"
                  />
                </label>
              )}
            </div>
          </DialogBody>
        </DialogMain>
        <DialogActions>
          {canChange && (
            <>
              <Button variant="danger-outline" size="md" stretch="auto" label="Delete" onClick={onDelete} />
              <Button variant="secondary" size="md" stretch="auto" label="Edit" onClick={onEdit} />
            </>
          )}
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            label={isChanged ? "Save notes" : "Close"}
            loading={isSaving}
            onClick={() => (isChanged ? void save() : onClose())}
          />
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
});
