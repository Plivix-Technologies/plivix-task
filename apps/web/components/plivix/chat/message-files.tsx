/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Icon } from "@makeplane/propel/components/icon";
import {
  FileSpreadsheetOutline,
  FileZipOutline,
  ImageOutline,
  MusicOutline,
  PagesOutline,
  VideoOutline,
} from "@makeplane/propel/icons";
import { convertBytesToSize } from "@plane/utils";
import { chatService } from "@/services/chat.service";
import type { TChatFile } from "@/services/chat.service";

const glyphOf = (type: string) => {
  if (type.startsWith("image/")) return ImageOutline;
  if (type.startsWith("video/")) return VideoOutline;
  if (type.startsWith("audio/")) return MusicOutline;
  if (/zip|compressed|tar/.test(type)) return FileZipOutline;
  if (/sheet|excel|csv/.test(type)) return FileSpreadsheetOutline;
  return PagesOutline;
};

type FileCardProps = { file: Pick<TChatFile, "name" | "type" | "size">; note?: string; children?: ReactNode };

export function FileCard({ file, note, children }: FileCardProps) {
  return (
    <span className="flex w-64 max-w-full items-center gap-2.5 rounded-lg border border-subtle bg-layer-2 px-3 py-2">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent-subtle text-accent-primary">
        <Icon icon={glyphOf(file.type)} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-xs-medium text-primary">{file.name}</span>
        <span className="block truncate text-caption-md-regular text-tertiary">
          {note ?? convertBytesToSize(file.size)}
        </span>
      </span>
      {children}
    </span>
  );
}

/** These show right in the message */
const isPicture = ({ type }: TChatFile) => /^image\/(png|jpeg|gif|webp)$/.test(type);

type Props = { workspaceSlug: string; channelId: string; files: TChatFile[] };

/** Pictures, sound and video to look at in the message, and a card for each other file */
export function MessageFiles({ workspaceSlug, channelId, files }: Props) {
  if (!files.length) return null;
  return (
    <ul className="flex flex-wrap gap-2 py-1">
      {files.map((file) => {
        const url = chatService.fileUrl(workspaceSlug, channelId, file.id);
        return (
          <li key={file.id} className="max-w-full">
            {file.type.startsWith("audio/") ? (
              // oxlint-disable-next-line jsx-a11y/media-has-caption -- nobody writes captions for a voice message
              <audio controls preload="metadata" src={url} aria-label={file.name} className="h-10 w-72 max-w-full" />
            ) : /^video\/(mp4|webm)$/.test(file.type) ? (
              // oxlint-disable-next-line jsx-a11y/media-has-caption -- nor for a video that a colleague sends
              <video
                controls
                preload="metadata"
                src={url}
                aria-label={file.name}
                className="max-h-72 max-w-full rounded-lg"
              />
            ) : (
              <a href={url} target="_blank" rel="noopener noreferrer" className="block rounded-lg">
                {isPicture(file) ? (
                  <img
                    src={url}
                    alt={file.name}
                    loading="lazy"
                    className="max-h-60 min-h-10 max-w-full rounded-lg border border-subtle object-contain"
                  />
                ) : (
                  <FileCard file={file} />
                )}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
