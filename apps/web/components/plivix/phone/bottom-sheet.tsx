/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { AnimatePresence, useDragControls } from "motion/react";
import * as m from "motion/react-m";
import { CloseOutline } from "@makeplane/propel/icons";
import { cn } from "@plane/utils";
import { EXIT } from "../motion/motion-provider";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  /** Almost as high as the screen, with a button to close it */
  isTall?: boolean;
  /** The title is only read out */
  isTitleHidden?: boolean;
  /** Stays at the top while the rest scrolls */
  header?: ReactNode;
  children: ReactNode;
};

/** A window that comes up from the bottom of a phone. A swipe down, a tap beside it or Escape closes it. */
export function BottomSheet({ isOpen, onClose, title, isTall, isTitleHidden, header, children }: Props) {
  const dragControls = useDragControls();
  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <AnimatePresence>
        {isOpen && (
          <Dialog.Portal keepMounted>
            <Dialog.Backdrop
              render={
                <m.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: EXIT }}
                  className="fixed inset-0 z-50 bg-backdrop"
                />
              }
            />
            <Dialog.Popup
              render={
                <m.div
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%", transition: EXIT }}
                  drag="y"
                  dragListener={false}
                  dragControls={dragControls}
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 1 }}
                  onDragEnd={(_event, { offset, velocity }) => {
                    if (offset.y > 100 || velocity.y > 500) onClose();
                  }}
                  className={cn(
                    "fixed inset-x-0 bottom-0 z-50 flex flex-col pb-[env(safe-area-inset-bottom)] outline-none",
                    isTall
                      ? "plivix-tall-sheet rounded-t-[30px] bg-surface-1"
                      : "max-h-[85dvh] rounded-t-2xl bg-layer-1"
                  )}
                />
              }
            >
              <div
                onPointerDown={(event) => dragControls.start(event)}
                className="flex shrink-0 touch-none flex-col items-center gap-3 px-4 pt-2.5 pb-3"
              >
                {!isTall && <span aria-hidden="true" className="h-1 w-9 rounded-full bg-layer-3" />}
                {isTall ? (
                  <div className="relative flex h-10 w-full items-center justify-center">
                    <Dialog.Title
                      className={cn("text-[18px] leading-6 font-medium text-primary", isTitleHidden && "sr-only")}
                    >
                      {title}
                    </Dialog.Title>
                    <button
                      type="button"
                      aria-label="Close"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={onClose}
                      className="absolute right-0 grid size-10 place-items-center rounded-full bg-layer-1 text-secondary outline-none focus-visible:ring-2 focus-visible:ring-accent-strong active:bg-layer-1-active"
                    >
                      <CloseOutline className="size-5" />
                    </button>
                  </div>
                ) : (
                  <Dialog.Title className="w-full text-h5-semibold text-primary">{title}</Dialog.Title>
                )}
              </div>
              {header}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">{children}</div>
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
