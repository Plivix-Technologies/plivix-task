/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useRef, useState } from "react";
import { Icon } from "@makeplane/propel/components/icon";
import { IconButton } from "@makeplane/propel/components/icon-button";
import { CloseOutline, MicOutline } from "@makeplane/propel/icons";
import { StopGlyph } from "@plivix/icons/glyphs";
import { showFailure } from "../form-dialog";

/** A forgotten recording stops */
const MAX_SECONDS = 300;
const TYPES = ["audio/webm", "audio/mp4", "audio/ogg"];

/** Records a voice message. The recording becomes a file of the message. */
export function VoiceButton({ onRecorded }: { onRecorded: (file: File, type: string) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const isKept = useRef(true);
  const [seconds, setSeconds] = useState<number | undefined>();
  const isRecording = seconds !== undefined;

  const stop = (keep: boolean) => {
    isKept.current = keep;
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      showFailure("Allow the microphone in your browser to record a voice message.");
      return;
    }
    const type = TYPES.find((name) => MediaRecorder.isTypeSupported(name)) ?? "";
    const next = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const parts: Blob[] = [];
    next.addEventListener("dataavailable", ({ data }) => parts.push(data));
    next.addEventListener("stop", () => {
      stream.getTracks().forEach((track) => track.stop());
      setSeconds(undefined);
      if (!isKept.current) return;
      const kind = (type || next.mimeType).split(";")[0];
      onRecorded(new File(parts, `Voice message.${kind.split("/")[1]}`, { type: kind }), kind);
    });
    recorder.current = next;
    isKept.current = true;
    next.start();
    setSeconds(0);
  };

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => setSeconds((value) => (value === undefined ? value : value + 1)), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);
  useEffect(() => {
    if (seconds === MAX_SECONDS) stop(true);
  }, [seconds]);
  // Leaving the page throws the recording away
  useEffect(() => () => stop(false), []);

  if (!isRecording)
    return (
      <IconButton
        variant="ghost"
        size="sm"
        icon={<Icon icon={MicOutline} />}
        aria-label="Record a voice message"
        onClick={() => void start()}
      />
    );
  return (
    <span className="flex items-center gap-1 rounded-md bg-danger-subtle pl-2 text-caption-md-medium text-danger-primary">
      <span className="size-2 animate-pulse rounded-full bg-danger-primary" />
      <span role="timer" aria-label="Recording" className="tabular-nums">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
      <IconButton
        variant="ghost"
        size="sm"
        icon={<Icon icon={StopGlyph} />}
        aria-label="Stop and add the recording"
        onClick={() => stop(true)}
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={<Icon icon={CloseOutline} />}
        aria-label="Throw the recording away"
        onClick={() => stop(false)}
      />
    </span>
  );
}
