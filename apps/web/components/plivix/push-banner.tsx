/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import { Button } from "@makeplane/propel/components/button";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { CloseOutline } from "@makeplane/propel/icons";
import { AnimatedBell, AnimatedIcon } from "@plivix/icons/animated";
import { setToast } from "@plane/blocks/toast";
import useLocalStorage from "@/hooks/use-local-storage";
import { usePush } from "./push";

/** Offers the notifications of this device to a person who has not chosen yet. They are easy to miss in the settings. */
export function PushBanner() {
  const { state, setIsOn } = usePush();
  const { storedValue: isClosed, setValue: setIsClosed } = useLocalStorage("plivix_push_banner_closed", false);
  const [isBusy, setIsBusy] = useState(false);
  if (state !== "off" || isClosed) return null;

  const turnOn = async () => {
    setIsBusy(true);
    try {
      await setIsOn(true);
    } catch {
      setToast({ type: "error", title: "Notifications are still off", message: "Please try again in a moment." });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-3 self-stretch border-b border-subtle bg-layer-1 px-3 py-2 md:px-5">
      <span className="shrink-0 text-tertiary">
        <AnimatedIcon icon={AnimatedBell} size={16} />
      </span>
      <p className="min-w-0 flex-1 text-body-xs-regular text-secondary">
        Get your notifications on this device, even when the app is closed.
      </p>
      <Button
        size="sm"
        variant="secondary"
        stretch="auto"
        label="Turn on"
        disabled={isBusy}
        onClick={() => void turnOn()}
      />
      <IconButton
        variant="ghost"
        size="sm"
        aria-label="Close"
        icon={<Icon icon={CloseOutline} />}
        onClick={() => setIsClosed(true)}
      />
    </div>
  );
}
