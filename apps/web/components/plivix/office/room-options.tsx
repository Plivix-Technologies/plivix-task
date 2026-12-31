/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@makeplane/propel/components/menu";
import { DeleteOutline, EditOutline, MoreHorizontalOutline } from "@makeplane/propel/icons";

type Props = { name: string; side?: "top" | "bottom"; onEdit: () => void; onDelete: () => void };

export const RoomOptions = ({ name, side = "bottom", onEdit, onDelete }: Props) => (
  <Menu>
    <MenuTrigger
      render={
        <IconButton
          variant="ghost"
          size="xs"
          icon={<Icon icon={MoreHorizontalOutline} />}
          aria-label={`Options for ${name}`}
        />
      }
    />
    <MenuContent side={side} align="end">
      <MenuItem icon={<Icon icon={EditOutline} />} label="Edit" onClick={onEdit} />
      <MenuItem icon={<Icon icon={DeleteOutline} />} label="Delete" onClick={onDelete} />
    </MenuContent>
  </Menu>
);
