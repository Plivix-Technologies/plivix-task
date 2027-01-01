/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

const RATE = 22_050;

export type TSound = "knock" | "ring";

/** Knuckles on wood: a short click, and the door that hums after it */
const knuckles = (time: number) =>
  Math.exp(-time * 38) * (Math.sin(2 * Math.PI * 170 * time) * 0.75 + Math.sin(2 * Math.PI * 395 * time) * 0.3) +
  Math.exp(-time * 190) * (Math.random() * 2 - 1) * 0.4;

const tone = (pitch: number) => (time: number) =>
  Math.min(1, time * 60) * Math.exp(-time * 9) * Math.sin(2 * Math.PI * pitch * time) * 0.45;

type TPart = { at: number; loud: number; wave: (time: number) => number };

const SOUNDS: Record<TSound | "silence", { length: number; parts: TPart[] }> = {
  knock: {
    length: 0.95,
    parts: [
      { at: 0, loud: 0.9, wave: knuckles },
      { at: 0.19, loud: 0.8, wave: knuckles },
      { at: 0.38, loud: 1, wave: knuckles },
    ],
  },
  ring: {
    length: 0.9,
    parts: [
      { at: 0, loud: 0.9, wave: tone(660) },
      { at: 0.18, loud: 0.9, wave: tone(880) },
    ],
  },
  silence: { length: 0.05, parts: [] },
};

/** A sound file, made here, so that there is nothing to load */
const fileOf = ({ length, parts }: (typeof SOUNDS)[TSound]) => {
  const count = Math.floor(length * RATE);
  const data = new DataView(new ArrayBuffer(44 + count * 2));
  const text = (at: number, value: string) =>
    [...value].forEach((char, index) => data.setUint8(at + index, char.charCodeAt(0)));
  text(0, "RIFF");
  data.setUint32(4, 36 + count * 2, true);
  text(8, "WAVEfmt ");
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  text(36, "data");
  data.setUint32(40, count * 2, true);
  for (let index = 0; index < count; index++) {
    const time = index / RATE;
    const value = parts.reduce((sum, { at, loud, wave }) => sum + (time < at ? 0 : loud * wave(time - at)), 0);
    data.setInt16(44 + index * 2, Math.max(-1, Math.min(1, value)) * 32_767, true);
  }
  return URL.createObjectURL(new Blob([data], { type: "audio/wav" }));
};

const files = new Map<string, string>();
let player: HTMLAudioElement | undefined;
let isUnlocked = false;

/** Gives back whether it is heard. A browser refuses sound until the person has clicked somewhere in the page. */
const play = async (name: TSound | "silence") => {
  player ??= new Audio();
  if (!files.has(name)) files.set(name, fileOf(SOUNDS[name]));
  player.src = files.get(name)!;
  try {
    await player.play();
    isUnlocked = true;
    return true;
  } catch {
    return false;
  }
};

/** Safari only plays later sounds on a player that a click started once, so the first click plays silence */
export const allowSound = () => {
  const events = ["pointerup", "keydown"] as const;
  const stop = () => events.forEach((event) => window.removeEventListener(event, unlock, true));
  const unlock = () => {
    if (isUnlocked) stop();
    else void play("silence");
  };
  if (!isUnlocked) events.forEach((event) => window.addEventListener(event, unlock, true));
  return stop;
};

const EVERY = 4_000;
/** So that open tabs take turns, and do not all knock at once */
const LOCK = "plivix-office-sound";

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

const HEARD = "plivix_office_heard";

/** How often this browser played the sound for something, counted over all tabs */
const heardOf = (id: string) => {
  try {
    const [last, count] = JSON.parse(localStorage.getItem(HEARD) ?? "[]") as [string?, number?];
    return last === id ? (count ?? 0) : 0;
  } catch {
    return 0;
  }
};

const countHeard = (id: string, count: number) => {
  try {
    localStorage.setItem(HEARD, JSON.stringify([id, count]));
  } catch {
    // Without storage, each tab counts for itself
  }
};

/** Plays a sound a few times for a knock, call or meeting, until the function that it gives back is called */
export const repeatSound = (name: TSound, id: string, times: number) => {
  const over = new AbortController();
  let mine = 0;
  const count = () => Math.max(mine, heardOf(id));
  const turn = async () => {
    if (count() >= times || !(await play(name))) return false;
    mine = count() + 1;
    countHeard(id, mine);
    await wait(EVERY);
    return true;
  };
  const run = async (): Promise<void> => {
    if (over.signal.aborted || count() >= times) return;
    const isHeard = await (navigator.locks
      ? navigator.locks.request(LOCK, { ifAvailable: true }, (lock) => (lock ? turn() : false))
      : turn());
    // Another tab plays it, or the browser still waits for a click
    if (!isHeard) await wait(500);
    return run();
  };
  void run();
  return () => over.abort();
};

export const playOnce = (name: TSound) => void play(name);
