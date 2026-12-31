/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@makeplane/propel/components/button";
import { AnimatedBell, AnimatedIcon } from "@plivix/icons/animated";
import useLocalStorage from "@/hooks/use-local-storage";
import { isInstalledApp } from "./live/refresh";
import { isAppleTouch } from "./phone/install-app";
import { BRAVE_HELP, isBrave, isPushAllowed, usePush } from "./push";

/** Some browsers put their question away in a corner, and then never answer */
const PATIENCE_MS = 10_000;

const howToAllow = () => {
  if (isAppleTouch()) return "Open the Settings of your iPhone, then Notifications, then Plivix Tasks, and allow them.";
  if (/Android/.test(navigator.userAgent))
    return "Hold the icon of Plivix Tasks on your phone, open App info, then Notifications, and allow them.";
  return "Click the three dots at the top of this window, open App info, and allow notifications.";
};

/**
 * The installed app only opens with notifications turned on. Where they are blocked or can't work, it says what to do
 * and lets the person go on, so that nobody is locked out. It looks once for each start, and never closes a page.
 */
export function PushGate({ children }: { children: ReactNode }) {
  const { state, error, setIsOn } = usePush();
  const [isOpen, setIsOpen] = useState(() => !isInstalledApp());
  const [isBusy, setIsBusy] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  // A device that will never show them is told so once
  const { storedValue: isTold, setValue: setIsTold } = useLocalStorage("plivix_push_unsupported_told", false);

  // When it is allowed already, `useKeepPush` does the rest
  const isFine = state === "on" || (state === "off" && isPushAllowed()) || (state === "unsupported" && isTold);
  if (!isOpen && (isFine || error)) setIsOpen(true);
  if (isOpen) return children;
  if (!state) return null;

  const turnOn = async () => {
    setIsBusy(true);
    const timer = setTimeout(() => {
      setIsBusy(false);
      setIsStuck(true);
    }, PATIENCE_MS);
    try {
      await setIsOn(true);
    } catch {
      setIsStuck(true);
    } finally {
      clearTimeout(timer);
      setIsBusy(false);
    }
  };
  const goOn = () => {
    if (state === "unsupported") setIsTold(true);
    setIsOpen(true);
  };

  const text = {
    off: "Plivix Tasks needs them, so that you don't miss messages, tasks and calls. Tap the button, then choose Allow.",
    blocked: `They are blocked on this device. ${howToAllow()} Then come back here.`,
    unsupported: isAppleTouch()
      ? "This iPhone can't show them yet. Update it to iOS 16.4 or newer, then open the app again."
      : "This device can't show them. Install the app with Chrome to get them.",
    on: "",
  }[state];

  return (
    <main className="grid size-full place-items-center overflow-y-auto bg-surface-1 px-6 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-accent-subtle text-accent-primary">
          <AnimatedIcon icon={AnimatedBell} size={32} />
        </span>
        <h1 className="text-heading-sm-semibold text-primary">Turn on notifications</h1>
        <p className="text-body-sm-regular text-secondary">{text}</p>
        {isStuck && (
          <p role="alert" className="text-body-xs-regular text-secondary">
            {isBrave()
              ? BRAVE_HELP
              : "That did not work. Check your connection and try again, or go on and turn them on later."}
          </p>
        )}
        <div className="mt-3 flex w-full flex-col gap-2">
          {state === "off" && (
            <Button
              variant="primary"
              size="lg"
              stretch="full"
              label="Turn on notifications"
              disabled={isBusy}
              onClick={() => void turnOn()}
            />
          )}
          {(state !== "off" || isStuck) && (
            <Button variant="secondary" size="lg" stretch="full" label="Go on for now" onClick={goOn} />
          )}
        </div>
      </div>
    </main>
  );
}
