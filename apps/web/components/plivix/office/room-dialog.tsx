/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { cn } from "@plane/utils";
import { officeService } from "@/services/office.service";
import type { TRoom } from "@/services/office.service";
import { FormDialog } from "../form-dialog";
import { TEXT_FIELD } from "../people-field";

const KINDS = [
  { kind: "meeting", label: "Meeting room", about: "Starts with the camera on" },
  { kind: "team", label: "Team room", about: "For talking while you work, camera off" },
] as const;

type Props = {
  workspaceSlug: string;
  /** Empty for a new room */
  room?: TRoom;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export function RoomDialog({ workspaceSlug, room, isOpen, onClose, onSaved }: Props) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"meeting" | "team">("meeting");
  useEffect(() => {
    if (!isOpen) return;
    setName(room?.name ?? "");
    setKind(room?.kind === "team" ? "team" : "meeting");
    // oxlint-disable-next-line react/exhaustive-deps -- a list that is loaded again must not undo what is typed
  }, [isOpen]);

  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title={room ? "Edit room" : "New room"}
      submitLabel={room ? "Save" : "Create"}
      canSubmit={!!name.trim()}
      onSubmit={async () => {
        const data = { name: name.trim(), kind };
        await (room
          ? officeService.updateRoom(workspaceSlug, room.id, data)
          : officeService.createRoom(workspaceSlug, data));
        onSaved();
      }}
    >
      <label className="flex flex-col gap-1.5 text-body-xs-medium text-secondary">
        Name
        <input
          value={name}
          maxLength={80}
          placeholder="e.g. Design room"
          onChange={(event) => setName(event.target.value)}
          className={TEXT_FIELD}
        />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-body-xs-medium text-secondary">Used for</legend>
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((option) => (
            <button
              key={option.kind}
              type="button"
              aria-pressed={option.kind === kind}
              onClick={() => setKind(option.kind)}
              className={cn(
                "rounded-md border px-3 py-2 text-left",
                option.kind === kind ? "border-accent-strong bg-accent-subtle" : "border-subtle hover:border-strong"
              )}
            >
              <span className="block text-body-xs-medium text-primary">{option.label}</span>
              <span className="block text-caption-md-regular text-tertiary">{option.about}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </FormDialog>
  );
}
