/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { observer } from "mobx-react";
import { Icon } from "@makeplane/propel/components/icon";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { ChevronDownOutline, KeyOutline, LockOutline, UnlockedOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { officeService } from "@/services/office.service";
import type { TRoom, TRoomAccess } from "@/services/office.service";
import { showFailure } from "../form-dialog";
import { useOffice } from "./use-office";

export const DOORS: { access: TRoomAccess; label: string; about: string; Icon: typeof LockOutline }[] = [
  { access: "open", label: "Open", about: "Everyone can walk in", Icon: UnlockedOutline },
  { access: "knock", label: "Knock first", about: "Someone inside lets people in", Icon: KeyOutline },
  { access: "closed", label: "Do not disturb", about: "Nobody can come in or knock", Icon: LockOutline },
];

type Props = { workspaceSlug: string; room: TRoom; canChange: boolean };

/** How the door of a room is, and a menu to change it */
export const DoorMenu = observer(function DoorMenu({ workspaceSlug, room, canChange: isInside }: Props) {
  const { refresh, canManage } = useOffice(workspaceSlug);
  const { label, Icon: DoorIcon } = DOORS.find(({ access }) => access === room.access) ?? DOORS[0]!;
  // The door of an office is only for its owner
  const canChange = canManage(room) || (isInside && !room.owner_id);
  const look = cn(
    "inline-flex shrink-0 items-center gap-1 rounded-full border border-subtle bg-surface-1 px-2 py-0.5 text-caption-sm-medium",
    room.access === "closed" ? "text-danger-primary" : "text-tertiary"
  );
  const content = (
    <>
      <DoorIcon className="size-3" />
      {label}
    </>
  );
  if (!canChange) return <span className={look}>{content}</span>;
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            aria-label={`Door: ${label}. Change`}
            className={cn(
              look,
              "outline-none hover:border-strong focus-visible:ring-2 focus-visible:ring-accent-strong"
            )}
          >
            {content}
            <ChevronDownOutline className="size-3" />
          </button>
        }
      />
      <MenuContent side="bottom" align="end">
        {DOORS.map(({ access, label: name, about, Icon: ItemIcon }) => (
          <MenuItem
            key={access}
            icon={<Icon icon={ItemIcon} />}
            label={name}
            description={about}
            selected={access === room.access}
            onClick={async () => {
              try {
                await officeService.updateRoom(workspaceSlug, room.id, { access });
              } catch (error) {
                showFailure(error);
              }
              void refresh();
            }}
          />
        ))}
      </MenuContent>
    </Menu>
  );
});
