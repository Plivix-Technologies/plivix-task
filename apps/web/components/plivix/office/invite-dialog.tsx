/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useState } from "react";
import { setToast } from "@plane/blocks/toast";
import { officeService } from "@/services/office.service";
import { FormDialog } from "../form-dialog";
import { PeopleField } from "../people-field";

type Props = { workspaceSlug: string; roomId: string; inRoom: string[]; isOpen: boolean; onClose: () => void };

export function InviteDialog({ workspaceSlug, roomId, inRoom, isOpen, onClose }: Props) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    if (isOpen) setIds([]);
  }, [isOpen]);
  return (
    <FormDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Call people in"
      submitLabel="Call"
      canSubmit={ids.length > 0}
      onSubmit={async () => {
        await officeService.invite(workspaceSlug, roomId, ids);
        setToast({ type: "success", title: "Calling", message: "They have a minute and a half to come in." });
      }}
    >
      <PeopleField label="Who" value={ids} onChange={setIds} exclude={inRoom} />
    </FormDialog>
  );
}
