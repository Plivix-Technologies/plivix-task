/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useState } from "react";
import type { ReactNode } from "react";
import {
  CameraOutline,
  ChevronDownOutline,
  LogOutOutline,
  MicOutline,
  MonitorOutline,
  VideoOutline,
  VolumeMaxOutline,
} from "@makeplane/propel/icons";
import { Icon } from "@makeplane/propel/components/icon";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@makeplane/propel/components/menu";
import { cn } from "@plane/utils";
import { showFailure } from "../form-dialog";
import { call } from "./call";
import type { TCall } from "./call";
import { Off } from "./parts";

const KINDS = [
  { kind: "audioinput", Icon: MicOutline },
  { kind: "audiooutput", Icon: VolumeMaxOutline },
  { kind: "videoinput", Icon: CameraOutline },
] as const;

type TChoice = { kind: MediaDeviceKind; id: string; label: string; isActive: boolean; isFirst: boolean };

/** Which microphone, speaker and camera to use */
function DeviceMenu({ className }: { className: string }) {
  const [choices, setChoices] = useState<TChoice[]>([]);
  const load = async () => {
    const lists = await Promise.all(
      KINDS.map(async ({ kind }) => {
        const devices = await call.devices(kind);
        const active = call.activeDevice(kind) ?? "default";
        return devices.map(({ deviceId, label }, index) => ({
          kind,
          id: deviceId,
          label,
          isActive: deviceId === active,
          isFirst: index === 0,
        }));
      })
    );
    setChoices(lists.flat());
  };
  return (
    <Menu onOpenChange={(isOpen) => isOpen && void load().catch(showFailure)}>
      <MenuTrigger
        render={
          <button type="button" aria-label="Choose microphone, speaker and camera" className={className}>
            <ChevronDownOutline className="size-4" />
          </button>
        }
      />
      <MenuContent side="top" align="center">
        {choices.map(({ kind, id, label, isActive, isFirst }, index) => {
          const { Icon: KindIcon } = KINDS.find((item) => item.kind === kind) ?? KINDS[0];
          return (
            <div key={`${kind}-${id}`}>
              {isFirst && index > 0 && <MenuSeparator />}
              <MenuItem
                icon={<Icon icon={KindIcon} />}
                label={label}
                selected={isActive}
                onClick={() => void call.useDevice(kind, id).catch(showFailure)}
              />
            </div>
          );
        })}
        {!choices.length && <MenuItem label="No devices found" disabled />}
      </MenuContent>
    </Menu>
  );
}

type ControlProps = { label: string; isOn: boolean; isSmall?: boolean; onClick: () => void; children: ReactNode };

function Control({ label, isOn, isSmall, onClick, children }: ControlProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "grid shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent-strong",
        isSmall ? "size-8" : "size-11",
        isOn ? "bg-accent-primary text-on-color" : "bg-layer-3 text-secondary hover:bg-layer-3-hover"
      )}
    >
      {children}
    </button>
  );
}

/** A phone can't share its screen from a browser */
const canShareScreen = () => typeof navigator.mediaDevices?.getDisplayMedia === "function";

type Props = { current: TCall; isSmall?: boolean; children?: ReactNode };

/** Microphone, camera, screen and leave */
export function CallControls({ current, isSmall, children }: Props) {
  const { hasMedia, phase, isMicOn, isCameraOn, isScreenOn } = current;
  const size = isSmall ? "size-4" : "size-5";
  return (
    <div className={cn("flex items-center", isSmall ? "gap-1.5" : "flex-wrap justify-center gap-2.5")}>
      {hasMedia && phase !== "connecting" && (
        <>
          <Control
            label={isMicOn ? "Turn microphone off" : "Turn microphone on"}
            isOn={isMicOn}
            isSmall={isSmall}
            onClick={() => void call.toggle("mic", !isMicOn)}
          >
            {isMicOn ? <MicOutline className={size} /> : <Off icon={MicOutline} className={size} />}
          </Control>
          <Control
            label={isCameraOn ? "Turn camera off" : "Turn camera on"}
            isOn={isCameraOn}
            isSmall={isSmall}
            onClick={() => void call.toggle("camera", !isCameraOn)}
          >
            {isCameraOn ? <VideoOutline className={size} /> : <Off icon={VideoOutline} className={size} />}
          </Control>
          {canShareScreen() && (
            <Control
              label={isScreenOn ? "Stop sharing your screen" : "Share your screen"}
              isOn={isScreenOn}
              isSmall={isSmall}
              onClick={() => void call.toggle("screen", !isScreenOn)}
            >
              <MonitorOutline className={size} />
            </Control>
          )}
          {!isSmall && (
            <DeviceMenu className="grid size-8 place-items-center rounded-full text-tertiary hover:bg-layer-transparent-hover" />
          )}
        </>
      )}
      {children}
      <button
        type="button"
        aria-label="Leave the room"
        title="Leave the room"
        onClick={call.leave}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-danger-primary text-body-xs-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-accent-strong",
          isSmall ? "size-8" : "h-11 px-4"
        )}
      >
        <LogOutOutline className={size} />
        {!isSmall && "Leave"}
      </button>
    </div>
  );
}
