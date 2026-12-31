/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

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
import timerIcon from "@/app/assets/timer-icon.svg?url";
import { TIME_TRACKING_URL } from "./monitor";

/** Always the newest version, without a sign-in. The timer offers later versions itself. */
const WINDOWS_URL = `${TIME_TRACKING_URL}/timer/windows`;
const SETUP_URL = `${TIME_TRACKING_URL}/sso?next=/start`;

const STEPS = [
  "Is the timer installed already? Press Stop in it, then right-click its icon in the taskbar and choose Exit.",
  "Open the file that you downloaded. If Windows says “unknown publisher”, press More info, then Run anyway.",
  "Open the timer and sign in. If you were signed in before, you still are.",
];

/** The desktop timer for Windows, and how to install or update it */
export function TimerDialog({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="sm">
        <DialogMain>
          <DialogHeader>
            <DialogHeading>
              <DialogTitle>Download the timer</DialogTitle>
            </DialogHeading>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col gap-4 text-body-xs-regular text-secondary">
              <div className="flex items-center gap-3">
                <img src={timerIcon} alt="" className="size-12 shrink-0" />
                <p>It records your working time from your computer. New versions are offered inside the timer later.</p>
              </div>
              <ol className="flex list-decimal flex-col gap-2 pl-5">
                {STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p>
                New to the timer, or on a Mac or Linux?{" "}
                <a href={SETUP_URL} target="_blank" rel="noopener noreferrer" className="text-link-primary underline">
                  Open the setup page
                </a>
              </p>
            </div>
          </DialogBody>
        </DialogMain>
        <DialogActions>
          <Button variant="secondary" size="md" stretch="auto" label="Close" onClick={onClose} />
          <Button
            variant="primary"
            size="md"
            stretch="auto"
            nativeButton={false}
            render={<a href={WINDOWS_URL} aria-label="Download for Windows" />}
            label="Download for Windows"
          />
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}
