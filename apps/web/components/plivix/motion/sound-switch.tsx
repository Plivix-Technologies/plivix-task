/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { MusicOutline } from "@makeplane/propel/icons";
import { Switch } from "@makeplane/propel/components/switch";
import { cn } from "@plane/utils";
import { useSounds } from "./sounds";

/** Turns the sounds of this browser on and off */
export function SoundSwitch({ className }: { className?: string }) {
  const [isOn, setIsOn] = useSounds();
  return (
    // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- the switch is the control
    <label className={cn("flex cursor-pointer items-center justify-between gap-3", className)}>
      <span className="flex items-center gap-2">
        <MusicOutline aria-hidden="true" className="size-4" />
        Sounds
      </span>
      <Switch size="md" checked={isOn} onCheckedChange={setIsOn} aria-label="Sounds" />
    </label>
  );
}
