/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { Switch } from "@makeplane/propel/components/switch";
import { setToast } from "@plane/blocks/toast";
import type { TPushState } from "./push";
import { isInstalledApp } from "./live/refresh";
import { usePush } from "./push";

const HINTS: Record<TPushState, string> = {
  on: "They show up here, even when the app is closed.",
  off: "Turn this on to get them here, even when the app is closed.",
  blocked: "Notifications are blocked. Allow them for this site in the settings of your browser or phone.",
  unsupported: "This browser can't show them. On an iPhone, add the app to your Home Screen first.",
};

/** Turns the notifications of this phone or computer on and off. */
export function PushSwitch({ className }: { className?: string }) {
  const { state, setIsOn } = usePush();
  const [isBusy, setIsBusy] = useState(false);
  if (!state) return null;
  const isAlwaysOn = state === "on" && isInstalledApp();

  const change = async (isOn: boolean) => {
    setIsBusy(true);
    try {
      await setIsOn(isOn);
    } catch {
      setToast({ type: "error", title: "Notifications are still off", message: "Please try again in a moment." });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className={className}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-body-sm-medium text-primary">Notifications on this device</span>
        <span className="text-caption-md-regular text-tertiary">
          {isAlwaysOn ? "They are always on in the installed app." : HINTS[state]}
        </span>
      </div>
      <Switch
        size="sm"
        checked={state === "on"}
        disabled={isBusy || isAlwaysOn || state === "blocked" || state === "unsupported"}
        onCheckedChange={(isOn) => void change(isOn)}
        aria-label="Notifications on this device"
      />
    </div>
  );
}
