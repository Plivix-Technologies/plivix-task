/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { observer } from "mobx-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { AddOutline, LockOutline, PresentationOutline } from "@makeplane/propel/icons";
import { Loader } from "@plane/blocks/skeleton";
import { calculateTimeAgo } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";
import { useAppRouter } from "@/hooks/use-app-router";
import { SectionPage } from "../section-page";
import { useWhiteboards } from "./use-whiteboards";
import { WhiteboardDialog } from "./whiteboard-dialog";
import { WhiteboardMenu } from "./whiteboard-menu";
import { EmptyArt } from "../motion/empty-art";

export const WhiteboardsPage = observer(function WhiteboardsPage({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useAppRouter();
  const { getUserDetails } = useMember();
  const { boards, error, refresh, isMine } = useWhiteboards(workspaceSlug);
  const [isOpen, setIsOpen] = useState(false);
  const show = useSearchParams().get("show");
  const shown = boards?.filter((board) => (show === "mine" ? isMine(board) : show !== "private" || board.is_private));

  return (
    <SectionPage
      icon={<PresentationOutline className="size-4 text-tertiary" />}
      title="Whiteboards"
      actions={
        <Button
          variant="primary"
          size="md"
          stretch="auto"
          icon={<Icon icon={AddOutline} />}
          label="Whiteboard"
          onClick={() => setIsOpen(true)}
        />
      }
    >
      <WhiteboardDialog
        workspaceSlug={workspaceSlug}
        canSetPrivate
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={(board) => {
          void refresh();
          router.push(`/${workspaceSlug}/whiteboards/${board.id}`);
        }}
      />
      <div className="mx-auto max-w-5xl p-5 md:p-8">
        {!!error && !boards && (
          <p role="alert" className="text-body-xs-regular text-secondary">
            The whiteboards could not be loaded.{" "}
            <button type="button" className="text-accent-primary underline" onClick={() => void refresh()}>
              Try again
            </button>
          </p>
        )}
        {!boards && !error && (
          <Loader className="flex flex-col gap-2">
            <Loader.Item height="56px" />
            <Loader.Item height="56px" />
          </Loader>
        )}
        {boards?.length === 0 && (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-strong px-4 py-10 text-center hover:bg-layer-transparent-hover"
          >
            <EmptyArt art="board" />
            <span className="mt-2 text-body-xs-medium text-primary">Start your first whiteboard</span>
            <span className="text-caption-md-regular text-tertiary">
              Draw together, collect ideas and turn a shape into a task.
            </span>
          </button>
        )}
        {!!boards?.length && !shown?.length && (
          <div className="flex flex-col items-center gap-3 py-10 text-center text-body-xs-regular text-tertiary">
            <EmptyArt art="board" />
            {show === "mine" ? "You have not made a whiteboard yet." : "You have no private whiteboards."}
          </div>
        )}
        {!!shown?.length && (
          <ul className="divide-y divide-subtle rounded-lg border border-subtle bg-surface-1">
            {shown.map((board) => (
              <li
                key={board.id}
                className="relative flex items-center gap-3 px-4 py-3 hover:bg-layer-transparent-hover"
              >
                <PresentationOutline className="size-5 shrink-0 text-accent-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/${workspaceSlug}/whiteboards/${board.id}`}
                    className="flex items-center gap-1.5 text-body-sm-medium text-primary after:absolute after:inset-0"
                  >
                    <span className="truncate">{board.name}</span>
                    {board.is_private && (
                      <LockOutline aria-label="Private" className="size-3.5 shrink-0 text-tertiary" />
                    )}
                  </Link>
                  <p className="truncate text-caption-md-regular text-tertiary">
                    {getUserDetails(board.created_by ?? "")?.display_name ?? "Someone who left"} · Changed{" "}
                    {calculateTimeAgo(board.updated_at)}
                  </p>
                </div>
                <div className="relative z-1">
                  <WhiteboardMenu workspaceSlug={workspaceSlug} board={board} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionPage>
  );
});
