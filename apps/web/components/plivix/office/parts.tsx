/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef } from "react";
import type { ComponentType } from "react";
import type { Track } from "livekit-client";
import { observer } from "mobx-react";
import { Avatar } from "@makeplane/propel/components/avatar";
import type { AvatarProps } from "@makeplane/propel/components/avatar";
import { cn, getFileURL } from "@plane/utils";
import { useMember } from "@/hooks/store/use-member";

type PersonProps = { id: string; size?: AvatarProps["size"]; tooltip?: boolean };

export const PersonAvatar = observer(function PersonAvatar({ id, size = "md", tooltip }: PersonProps) {
  const user = useMember().getUserDetails(id);
  return (
    <Avatar
      size={size}
      alt={user?.display_name ?? "Someone"}
      tooltip={tooltip}
      fallback={user?.display_name[0]?.toUpperCase()}
      src={getFileURL(user?.avatar_url ?? "")}
    />
  );
});

/** An icon with a line through it, for a microphone or camera that is off */
export const Off = ({
  icon: OffIcon,
  className,
}: {
  icon: ComponentType<{ className?: string }>;
  className?: string;
}) => (
  <span className={cn("relative inline-grid place-items-center", className)}>
    <OffIcon className="size-full" />
    <span className="absolute h-[125%] w-[1.5px] rotate-45 rounded-full bg-current" />
  </span>
);

type PictureProps = { track: Track; label: string; isMirrored?: boolean; isWhole?: boolean };

/** The camera or the screen of someone */
export function Picture({ track, label, isMirrored, isWhole }: PictureProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);
  return (
    <video
      ref={ref}
      aria-label={label}
      autoPlay
      playsInline
      muted
      className={cn("size-full", isWhole ? "object-contain" : "object-cover", isMirrored && "-scale-x-100")}
    />
  );
}

/** Plays the voice of someone, or the sound of their screen */
export function Sound({ track }: { track: Track }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);
  // oxlint-disable-next-line jsx-a11y/media-has-caption -- people who talk have no captions
  return <audio ref={ref} autoPlay />;
}

/** Two soft tones, for a knock and a call */
export const ring = () => {
  try {
    const context = new AudioContext();
    [0, 0.18].forEach((delay, index) => {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const start = context.currentTime + delay;
      tone.frequency.value = index ? 880 : 660;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
      tone.connect(volume).connect(context.destination);
      tone.start(start);
      tone.stop(start + 0.32);
    });
    setTimeout(() => void context.close(), 1_000);
  } catch {
    // A browser may refuse sound before the first click. The card is there all the same.
  }
};
