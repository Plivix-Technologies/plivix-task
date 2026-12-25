/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { ReactNode } from "react";
import { Dialog } from "@base-ui/react/dialog";
import { AnimatePresence, useDragControls } from "motion/react";
import * as m from "motion/react-m";
import { EXIT } from "../motion/motion-provider";

type Props = { isOpen: boolean; onClose: () => void; title: string; children: ReactNode };

/** A window that comes up from the bottom of a phone. A swipe down, a tap beside it or Escape closes it. */
export function BottomSheet({ isOpen, onClose, title, children }: Props) {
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
                  className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-2xl bg-layer-1 pb-[env(safe-area-inset-bottom)] outline-none"
                />
              }
            >
              <div
                onPointerDown={(event) => dragControls.start(event)}
                className="flex shrink-0 touch-none flex-col items-center gap-3 px-4 pt-2.5 pb-3"
              >
                <span aria-hidden="true" className="h-1 w-9 rounded-full bg-layer-3" />
                <Dialog.Title className="w-full text-h5-semibold text-primary">{title}</Dialog.Title>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">{children}</div>
            </Dialog.Popup>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
