/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { observer } from "mobx-react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { AtOutline, AttachOutline, CloseOutline, ReactionOutline } from "@makeplane/propel/icons";
import { stringToEmoji } from "@plane/blocks/emoji-icon-picker";
import { EmojiReactionPicker } from "@plane/blocks/emoji-reaction";
import type { EditorRefApi } from "@plane/editor";
import { EFileAssetType, EIssueCommentAccessSpecifier } from "@plane/types";
import { isCommentEmpty } from "@plane/utils";
import { FormatGlyph, SendGlyph } from "@plivix/icons/glyphs";
import { LiteTextEditor } from "@/components/editor/lite-text";
import { IssueCommentToolbar } from "@/components/editor/lite-text/toolbar";
import { useEditorAsset } from "@/hooks/store/use-editor-asset";
import { useWorkspace } from "@/hooks/store/use-workspace";
import useLocalStorage, { getValueFromLocalStorage, setValueIntoLocalStorage } from "@/hooks/use-local-storage";
import { showFailure } from "../form-dialog";
import { FileCard } from "./message-files";
import { useAttachments } from "./use-attachments";
import { VoiceButton } from "./voice-button";
import { throwPlane } from "../motion/chat-motion";

const EMPTY = "<p></p>";
// The buttons work on the text, which keeps its cursor
const keepFocus = (event: MouseEvent) => event.preventDefault();

type Props = {
  /** Another id is another text */
  id: string;
  workspaceSlug: string;
  channelId: string;
  placeholder: string;
  /** A message that is changed. A new one keeps its text on this device until it is sent. */
  initialValue?: string;
  /** Start writing at once */
  hasFocus?: boolean;
  submitLabel?: string;
  /** Stands under the text, such as a choice about where the message goes */
  children?: ReactNode;
  /** Rejecting keeps the text */
  onSubmit: (html: string, fileIds: string[]) => Promise<void>;
};

/** Where a message is written. Enter sends it, Shift and Enter starts a new line. */
export const Composer = observer(function Composer(props: Props) {
  const {
    id,
    workspaceSlug,
    channelId,
    placeholder,
    initialValue,
    submitLabel = "Send",
    hasFocus = false,
    children,
    onSubmit,
  } = props;
  const isNew = initialValue === undefined;
  const draftKey = `plivix_draft_${id}`;
  const { getWorkspaceBySlug } = useWorkspace();
  const { uploadEditorAsset, duplicateEditorAsset } = useEditorAsset();
  const { storedValue: isFormatting, setValue: setIsFormatting } = useLocalStorage("plivix_chat_format", false);
  const attachments = useAttachments(workspaceSlug, channelId);
  const editorRef = useRef<EditorRefApi>(null);
  const picker = useRef<HTMLInputElement>(null);
  const isBusy = useRef(false);
  const [start] = useState<string>(() => initialValue ?? getValueFromLocalStorage(draftKey, EMPTY));
  const [html, setHtml] = useState(start);
  const [isReady, setIsReady] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const isEmpty = isCommentEmpty(html);
  const canSend = isReady && !attachments.isUploading && (!isEmpty || attachments.files.length > 0);

  const keepDraft = (value: string) => {
    if (!isNew) return;
    if (isCommentEmpty(value)) localStorage.removeItem(draftKey);
    else setValueIntoLocalStorage(draftKey, value);
  };

  const fieldRef = useRef<HTMLDivElement>(null);
  const submit = async () => {
    // A picture that is still on its way would be lost
    if (!canSend || isBusy.current || !editorRef.current?.isEditorReadyToDiscard()) return;
    isBusy.current = true;
    setIsSending(true);
    if (isNew) throwPlane(fieldRef.current);
    try {
      await onSubmit(
        isEmpty ? EMPTY : html,
        attachments.files.flatMap((file) => file.id ?? [])
      );
      keepDraft(EMPTY);
      attachments.clear();
      editorRef.current?.clearEditor();
      setHtml(EMPTY);
    } catch (error) {
      showFailure(error);
    } finally {
      isBusy.current = false;
      setIsSending(false);
    }
  };

  // The editor keeps the first function that it gets
  const latestSubmit = useRef(submit);
  useEffect(() => {
    latestSubmit.current = submit;
  });

  /** Files that are dropped or pasted go with the message instead of into its text */
  const take = (event: { preventDefault: () => void; stopPropagation: () => void }, data: DataTransfer) => {
    if (!isNew || !data.files.length) return;
    event.preventDefault();
    event.stopPropagation();
    attachments.add(data.files);
  };
  const insert = (text: string) => editorRef.current?.setEditorValueAtCursorPosition(text);

  return (
    <div
      ref={fieldRef}
      onDropCapture={(event) => take(event, event.dataTransfer)}
      onPasteCapture={(event) => take(event, event.clipboardData)}
      className="w-full overflow-hidden rounded-xl border border-strong bg-surface-1 transition-shadow focus-within:border-accent-strong focus-within:ring-2 focus-within:ring-accent-strong/20"
    >
      {isFormatting && (
        <div className="border-b border-subtle px-1 py-0.5 [&_[role=toolbar]>:last-child]:hidden">
          <IssueCommentToolbar
            accessSpecifier={EIssueCommentAccessSpecifier.INTERNAL}
            executeCommand={(item) => {
              // @ts-expect-error the same mismatch as in the comments of a task
              editorRef.current?.executeMenuItemCommand({ itemKey: item.itemKey, ...item.extraProps });
            }}
            handleSubmit={() => void submit()}
            isCommentEmpty={isEmpty}
            isSubmitting={isSending}
            showAccessSpecifier={false}
            showSubmitButton={false}
            editorRef={isReady ? editorRef.current : null}
          />
        </div>
      )}
      <div className="px-3 pt-2.5">
        <LiteTextEditor
          editable
          ref={editorRef}
          id={id}
          workspaceId={getWorkspaceBySlug(workspaceSlug)?.id ?? ""}
          workspaceSlug={workspaceSlug}
          initialValue={start}
          placeholder={placeholder}
          handleEditorReady={setIsReady}
          onChange={(_json, value) => {
            setHtml(value);
            keepDraft(value);
          }}
          onEnterKeyPress={() => void latestSubmit.current()}
          uploadFile={async (blockId, file) => {
            const { asset_id } = await uploadEditorAsset({
              blockId,
              data: { entity_identifier: "", entity_type: EFileAssetType.COMMENT_DESCRIPTION },
              file,
              workspaceSlug,
            });
            return asset_id;
          }}
          duplicateFile={async (assetId) => {
            const { asset_id } = await duplicateEditorAsset({
              assetId,
              entityType: EFileAssetType.COMMENT_DESCRIPTION,
              workspaceSlug,
            });
            return asset_id;
          }}
          autofocus={hasFocus && "end"}
          isSubmitting={isSending}
          variant="none"
          containerClassName="min-h-min max-h-[200px] overflow-y-auto overscroll-contain p-0!"
          parentClassName="w-full rounded-none border-0 p-0"
          displayConfig={{ fontSize: "small-font" }}
        />
      </div>
      {attachments.files.length > 0 && (
        <ul aria-label="Files" className="flex flex-wrap gap-2 px-3 pt-2">
          {attachments.files.map((file) => (
            <li key={file.key} className="max-w-full">
              <FileCard file={file} note={file.id ? undefined : `Uploading ${Math.round(file.progress * 100)}%`}>
                <IconButton
                  variant="ghost"
                  size="xs"
                  icon={<Icon icon={CloseOutline} />}
                  aria-label={`Remove ${file.name}`}
                  onClick={() => attachments.remove(file.key)}
                />
              </FileCard>
            </li>
          ))}
        </ul>
      )}
      <div className="flex min-h-10 items-center gap-0.5 px-1.5 py-1">
        {isNew && (
          <>
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              onChange={({ target }) => {
                attachments.add(target.files ?? []);
                target.value = "";
              }}
            />
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Icon icon={AttachOutline} />}
              aria-label="Attach files"
              onClick={() => picker.current?.click()}
            />
          </>
        )}
        <EmojiReactionPicker
          isOpen={isPicking}
          handleToggle={setIsPicking}
          onChange={(emoji) => insert(stringToEmoji(emoji))}
          render={
            <IconButton variant="ghost" size="sm" icon={<Icon icon={ReactionOutline} />} aria-label="Add an emoji" />
          }
          placement="top-start"
        />
        <IconButton
          variant="ghost"
          size="sm"
          icon={<Icon icon={AtOutline} />}
          aria-label="Mention someone"
          onMouseDown={keepFocus}
          onClick={() => insert("@")}
        />
        {isNew && <VoiceButton onRecorded={(file, type) => attachments.add([file], type)} />}
        <IconButton
          variant="ghost"
          size="sm"
          icon={<Icon icon={FormatGlyph} />}
          aria-label="Format the text"
          aria-pressed={!!isFormatting}
          onMouseDown={keepFocus}
          onClick={() => setIsFormatting(!isFormatting)}
        />
        <span className="min-w-0 flex-1 truncate px-1">{children}</span>
        <IconButton
          variant="primary"
          size="sm"
          icon={<Icon icon={SendGlyph} />}
          aria-label={submitLabel}
          disabled={!canSend || isSending}
          onMouseDown={keepFocus}
          onClick={() => void submit()}
        />
      </div>
    </div>
  );
});
