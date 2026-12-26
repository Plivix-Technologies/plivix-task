/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useRef, useState } from "react";
import { chatService } from "@/services/chat.service";
import { showFailure } from "../form-dialog";

const MAX_FILES = 10;

export type TAttachment = {
  key: number;
  name: string;
  type: string;
  size: number;
  /** From 0 to 1 */
  progress: number;
  /** Known when the file is on the server */
  id?: string;
};

/** The files that go with the next message. They upload while the person writes. */
export const useAttachments = (workspaceSlug: string, channelId: string) => {
  const [files, setFiles] = useState<TAttachment[]>([]);
  const lastKey = useRef(0);

  const change = (key: number, data: Partial<TAttachment>) =>
    setFiles((rows) => rows.map((row) => (row.key === key ? { ...row, ...data } : row)));
  const remove = (key: number) => setFiles((rows) => rows.filter((row) => row.key !== key));

  const upload = async (file: File, type?: string) => {
    lastKey.current += 1;
    const key = lastKey.current;
    setFiles((rows) => [...rows, { key, name: file.name, type: type ?? file.type, size: file.size, progress: 0 }]);
    try {
      const { id } = await chatService.upload(
        workspaceSlug,
        channelId,
        file,
        (progress) => change(key, { progress }),
        type
      );
      change(key, { id, progress: 1 });
    } catch (error) {
      remove(key);
      showFailure(error instanceof Error ? error.message : error);
    }
  };

  const add = (list: Iterable<File>, type?: string) => {
    const all = Array.from(list);
    const room = MAX_FILES - files.length;
    if (all.length > room) showFailure(`A message can have at most ${MAX_FILES} files.`);
    all.slice(0, room).forEach((file) => void upload(file, type));
  };

  return { files, add, remove, clear: () => setFiles([]), isUploading: files.some(({ id }) => !id) };
};
