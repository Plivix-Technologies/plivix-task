/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import { useParams, useSearchParams } from "next/navigation";
import { LockOutline, PresentationOutline, UserOutline } from "@makeplane/propel/icons";
import { useAppRouter } from "@/hooks/use-app-router";
import { SidebarRow } from "../sidebar/row";
import { SectionSidebar, SidebarNote } from "../sidebar/section-sidebar";
import { SidebarGroup } from "../sidebar/sidebar-group";
import { useWhiteboards } from "./use-whiteboards";
import { WhiteboardDialog } from "./whiteboard-dialog";

export const WhiteboardsSidebar = observer(function WhiteboardsSidebar({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const boardId = useParams().boardId?.toString();
  const show = useSearchParams().get("show");
  const { boards, refresh, isMine } = useWhiteboards(workspaceSlug);
  const [isOpen, setIsOpen] = useState(false);
  const url = `/${workspaceSlug}/whiteboards`;

  return (
    <SectionSidebar title="Whiteboards" create={{ label: "New whiteboard", onClick: () => setIsOpen(true) }}>
      <WhiteboardDialog
        workspaceSlug={workspaceSlug}
        canSetPrivate
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={(board) => {
          void refresh();
          router.push(`${url}/${board.id}`);
        }}
      />
      <div className="flex flex-col gap-0.5">
        <SidebarRow
          href={url}
          icon={<PresentationOutline className="size-4" />}
          label="All whiteboards"
          count={boards?.length}
          isActive={!boardId && !show}
        />
        <SidebarRow
          href={`${url}?show=mine`}
          icon={<UserOutline className="size-4" />}
          label="Created by me"
          count={boards?.filter(isMine).length}
          isActive={!boardId && show === "mine"}
        />
        <SidebarRow
          href={`${url}?show=private`}
          icon={<LockOutline className="size-4" />}
          label="Private"
          count={boards?.filter((board) => board.is_private).length}
          isActive={!boardId && show === "private"}
        />
      </div>
      <SidebarGroup id="whiteboards" title="Whiteboards">
        {boards?.map((board) => (
          <SidebarRow
            key={board.id}
            href={`${url}/${board.id}`}
            icon={<PresentationOutline className="size-4" />}
            label={board.name}
            isActive={boardId === board.id}
          />
        ))}
        {boards?.length === 0 && <SidebarNote>No whiteboards yet</SidebarNote>}
      </SidebarGroup>
    </SectionSidebar>
  );
});
