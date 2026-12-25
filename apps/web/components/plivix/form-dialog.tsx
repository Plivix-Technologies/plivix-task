/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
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
import { setToast } from "@plane/blocks/toast";

/** The first message in what the server answered, such as {"name": ["Write a name."]} */
export const messageOf = (error: unknown): string | undefined => {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && !(error instanceof Error)) return messageOf(Object.values(error)[0]);
  return undefined;
};

export const showFailure = (error?: unknown) =>
  setToast({
    type: "error",
    title: "That didn't work",
    message: messageOf(error) ?? "Check your connection and try again.",
  });

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  submitLabel: string;
  canSubmit: boolean;
  /** Rejecting keeps the window open and shows the message */
  onSubmit: () => Promise<void>;
  children: ReactNode;
};

/** A window with a form, a button to save it and one to cancel */
export function FormDialog({ isOpen, onClose, title, submitLabel, canSubmit, onSubmit, children }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const save = async () => {
    if (!canSubmit || isSaving) return;
    setIsSaving(true);
    try {
      await onSubmit();
      onClose();
    } catch (error) {
      showFailure(error);
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void save();
          }}
        >
          <DialogMain>
            <DialogHeader>
              <DialogHeading>
                <DialogTitle>{title}</DialogTitle>
              </DialogHeading>
            </DialogHeader>
            <DialogBody>
              {/* A long form scrolls, so that its buttons stay in view. The padding leaves room for focus rings. */}
              <div className="vertical-scrollbar -mx-1 scrollbar-sm flex max-h-[60dvh] flex-col gap-4 overflow-y-auto px-1 pb-1">
                {children}
              </div>
            </DialogBody>
          </DialogMain>
          <DialogActions>
            <Button variant="secondary" size="md" stretch="auto" type="button" label="Cancel" onClick={onClose} />
            <Button
              variant="primary"
              size="md"
              stretch="auto"
              type="submit"
              label={submitLabel}
              loading={isSaving}
              disabled={!canSubmit}
            />
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
