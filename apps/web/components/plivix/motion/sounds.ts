/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useSyncExternalStore } from "react";

/**
 * Short, quiet sounds for what the person does. They are made here, so there is nothing to load, and the person turns
 * them off in the menu of their account. Nothing that others do makes one of these sounds.
 */
const KEY = "plivix_sounds";
const LOUD = 0.11;

const listeners = new Set<() => void>();

const areOn = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Whether this browser plays sounds, and what changes that */
export const useSounds = () => {
  const isOn = useSyncExternalStore(subscribe, areOn, () => true);
  const set = (value: boolean) => {
    try {
      localStorage.setItem(KEY, value ? "on" : "off");
    } catch {
      return;
    }
    for (const listener of listeners) listener();
    if (value) play("pop");
  };
  return [isOn, set] as const;
};

type TNote = {
  at: number;
  pitch: number;
  /** Where the pitch ends, when it glides */
  to?: number;
  length: number;
  loud?: number;
  shape?: OscillatorType;
};

/** A bar of wood that is struck: the note, and a short one far above it */
const bar = (at: number, pitch: number, length = 0.32): TNote[] => [
  { at, pitch, length },
  { at, pitch: pitch * 4, length: 0.06, loud: 0.35 },
];

const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

const SOUNDS = {
  /** `step`: each task of the day sounds a little higher */
  done: (step: number) => {
    const from = Math.min(step, SCALE.length - 1);
    return [...bar(0, SCALE[from]), ...bar(0.09, SCALE[from] * 1.5, 0.45)];
  },
  /** Plix comes down on something */
  thump: () => [
    { at: 0, pitch: 170, to: 52, length: 0.2, loud: 2.2 },
    { at: 0, pitch: 520, to: 180, length: 0.05, loud: 0.5, shape: "triangle" as const },
  ],
  /** It winds up and spins, higher and higher */
  rise: () =>
    Array.from({ length: 12 }, (_, index) => ({
      at: 0.5 + index * 0.06 - index ** 2 * 0.0008,
      pitch: 330 * 2 ** (index / 7),
      length: 0.07,
      loud: 0.3 + index * 0.035,
      shape: "triangle" as const,
    })),
  /** It unfolds: a deep one under a chord, and bells that run up */
  bloom: () => [
    { at: 0, pitch: 130, to: 48, length: 0.5, loud: 2.4 },
    ...[261.63, 392, 523.25, 659.25].map((pitch) => ({ at: 0.02, pitch, length: 1.5, loud: 0.55 })),
    ...[0, 2, 3, 5].flatMap((step, index) => bar(0.1 + index * 0.085, SCALE[step] * 2, index === 3 ? 1 : 0.35)),
  ],
  tick: (step: number) => bar(0, SCALE[step % SCALE.length], 0.12),
  chirp: (step: number) => {
    const pitch = 2100 + (step % 3) * 260;
    return [
      { at: 0, pitch, to: pitch * 1.45, length: 0.07, loud: 0.5 },
      { at: 0.1, pitch: pitch * 1.1, to: pitch * 1.6, length: 0.09, loud: 0.5 },
    ];
  },
  pop: () => [{ at: 0, pitch: 320, to: 900, length: 0.08, loud: 0.9 }],
  send: () => [{ at: 0, pitch: 420, to: 1250, length: 0.16, loud: 0.45, shape: "triangle" as const }],
} satisfies Record<string, (step: number) => TNote[]>;

let context: AudioContext | undefined;

/** Plays at once or not at all: a browser that does not allow sound yet stays silent. */
export const play = (name: keyof typeof SOUNDS, step = 0) => {
  if (!areOn() || typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
    const start = context.currentTime + 0.01;
    for (const { at, pitch, to, length, loud = 1, shape = "sine" } of SOUNDS[name](step) as TNote[]) {
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.type = shape;
      tone.frequency.setValueAtTime(pitch, start + at);
      if (to) tone.frequency.exponentialRampToValueAtTime(to, start + at + length);
      volume.gain.setValueAtTime(0.0001, start + at);
      volume.gain.exponentialRampToValueAtTime(LOUD * loud, start + at + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
      tone.connect(volume).connect(context.destination);
      tone.start(start + at);
      tone.stop(start + at + length + 0.02);
    }
  } catch {
    // A sound is never worth an error
  }
};
