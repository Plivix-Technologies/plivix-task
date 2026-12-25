/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useSyncExternalStore } from "react";
import type { Participant, Room, Track } from "livekit-client";
import { setToast } from "@plane/blocks/toast";
import { officeService } from "@/services/office.service";
import type { TRoom, TRoomRequest } from "@/services/office.service";

export type TCallPerson = {
  id: string;
  isMe: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  hasWeakConnection: boolean;
  camera?: Track;
  screen?: Track;
  /** What others hear of this person. Empty for the person at this device. */
  sounds: Track[];
};

export type TCall = {
  workspaceSlug: string;
  roomId: string;
  phase: "connecting" | "on" | "reconnecting";
  /** False while the server has no media server */
  hasMedia: boolean;
  isMicOn: boolean;
  isCameraOn: boolean;
  isScreenOn: boolean;
  /** The browser waits for a click before it plays sound */
  isSilenced: boolean;
  people: TCallPerson[];
};

/** The knock of this person that still waits for an answer */
export type TKnock = { workspaceSlug: string; request: TRoomRequest };

type TState = { call?: TCall; knock?: TKnock };
export type TDevice = "mic" | "camera" | "screen";

const DEVICE_NAMES = { mic: "microphone", camera: "camera", screen: "screen" };

/**
 * The call that this page is in. It lives outside of the components, so that it goes on while the person opens other
 * pages of the app.
 */
class Call {
  private state: TState = {};
  private listeners = new Set<() => void>();
  private room?: Room;
  /** Goes up with each join and leave, so that a slow join can see that it is not wanted anymore */
  private turn = 0;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  get = () => this.state;

  private set(state: TState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  private change(changes: Partial<TCall>) {
    if (this.state.call) this.set({ ...this.state, call: { ...this.state.call, ...changes } });
  }

  /** Goes into a room, or knocks when its door is not open. Gives back whether the person is in. */
  async enter(workspaceSlug: string, target: Pick<TRoom, "id" | "kind">): Promise<boolean> {
    if (this.state.call?.roomId === target.id) return true;
    const turn = ++this.turn;
    const { request, call } = await officeService.join(workspaceSlug, target.id);
    if (turn !== this.turn) {
      if (!request && this.state.call?.roomId !== target.id) void officeService.leave(workspaceSlug, target.id);
      return false;
    }
    if (request) {
      this.set({ ...this.state, knock: { workspaceSlug, request } });
      return false;
    }
    const { knock } = this.state;
    if (knock && knock.request.room_id !== target.id) this.cancelKnock();
    // The server already moved the person, so there is nothing to tell it about the room before
    this.hangUp();
    this.set({
      call: {
        workspaceSlug,
        roomId: target.id,
        phase: call ? "connecting" : "on",
        hasMedia: !!call,
        isMicOn: false,
        isCameraOn: false,
        isScreenOn: false,
        isSilenced: false,
        people: [],
      },
    });
    if (!call) return true;
    try {
      await this.connect(call, turn, target.kind === "meeting");
    } catch (error) {
      if (turn !== this.turn) return false;
      this.leave();
      throw error;
    }
    return true;
  }

  private async connect({ url, token }: { url: string; token: string }, turn: number, withCamera: boolean) {
    const { DisconnectReason, Room: LiveRoom, RoomEvent, VideoPresets } = await import("livekit-client");
    if (turn !== this.turn) return;
    const room = new LiveRoom({
      // Nobody sends or gets a bigger picture than someone looks at
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: { resolution: VideoPresets.h720.resolution },
      disconnectOnPageLeave: false,
    });
    this.room = room;
    const read = () => this.room === room && this.read(room);
    [
      RoomEvent.ParticipantConnected,
      RoomEvent.ParticipantDisconnected,
      RoomEvent.TrackSubscribed,
      RoomEvent.TrackUnsubscribed,
      RoomEvent.TrackMuted,
      RoomEvent.TrackUnmuted,
      RoomEvent.LocalTrackPublished,
      RoomEvent.LocalTrackUnpublished,
      RoomEvent.ActiveSpeakersChanged,
      RoomEvent.ConnectionQualityChanged,
      RoomEvent.AudioPlaybackStatusChanged,
      RoomEvent.Reconnecting,
      RoomEvent.Reconnected,
    ].forEach((event) => room.on(event, read));
    room.on(RoomEvent.Disconnected, (reason) => {
      if (this.room !== room) return;
      const isElsewhere = reason === DisconnectReason.DUPLICATE_IDENTITY;
      // In the other window the person is still in the room
      if (isElsewhere) this.forget();
      else this.leave();
      setToast({
        type: "info",
        title: "You left the call",
        message: isElsewhere ? "You joined it in another window or on another device." : "The connection was lost.",
      });
    });
    await room.connect(url, token);
    if (turn !== this.turn) {
      void room.disconnect();
      return;
    }
    this.read(room);
    await this.toggle("mic", true);
    if (withCamera && turn === this.turn) await this.toggle("camera", true);
  }

  private read(room: Room) {
    const personOf = (participant: Participant): TCallPerson => {
      const isMe = participant === room.localParticipant;
      const tracks = [...participant.trackPublications.values()].flatMap(({ track, isMuted }) =>
        track && !isMuted ? [track] : []
      );
      const from = (source: string) => tracks.find((track) => String(track.source) === source);
      return {
        id: participant.identity,
        isMe,
        isSpeaking: participant.isSpeaking,
        isMuted: !participant.isMicrophoneEnabled,
        hasWeakConnection: String(participant.connectionQuality) === "poor",
        camera: from("camera"),
        screen: from("screen_share"),
        sounds: isMe ? [] : tracks.filter((track) => String(track.kind) === "audio"),
      };
    };
    const me = room.localParticipant;
    const state = String(room.state);
    this.change({
      phase: state === "connected" ? "on" : state === "connecting" ? "connecting" : "reconnecting",
      isMicOn: me.isMicrophoneEnabled,
      isCameraOn: me.isCameraEnabled,
      isScreenOn: me.isScreenShareEnabled,
      isSilenced: !room.canPlaybackAudio,
      people: [me, ...room.remoteParticipants.values()].map(personOf),
    });
  }

  toggle = async (device: TDevice, isOn: boolean) => {
    const room = this.room;
    if (!room) return;
    const me = room.localParticipant;
    try {
      if (device === "mic") await me.setMicrophoneEnabled(isOn);
      else if (device === "camera") await me.setCameraEnabled(isOn);
      else await me.setScreenShareEnabled(isOn, { audio: true });
    } catch (error) {
      const name = (error as Error)?.name;
      // Closing the window that asks which screen to share is not a failure
      if (this.room === room && !(device === "screen" && name === "NotAllowedError"))
        setToast({
          type: "error",
          title: `Your ${DEVICE_NAMES[device]} is off`,
          message:
            name === "NotAllowedError"
              ? `Allow the ${DEVICE_NAMES[device]} for this site in your browser, then turn it on again.`
              : `The ${DEVICE_NAMES[device]} could not be started. Is another app using it?`,
        });
    }
    if (this.room === room) this.read(room);
  };

  /** Call it from a click */
  startSound = () => void this.room?.startAudio();

  devices = async (kind: "audioinput" | "videoinput" | "audiooutput") => {
    const { Room: LiveRoom } = await import("livekit-client");
    // Without a permission, a browser gives devices without a name
    return (await LiveRoom.getLocalDevices(kind, false)).filter(({ deviceId, label }) => deviceId && label);
  };

  activeDevice = (kind: MediaDeviceKind) => this.room?.getActiveDevice(kind);

  useDevice = async (kind: MediaDeviceKind, id: string) => {
    await this.room?.switchActiveDevice(kind, id);
  };

  private hangUp() {
    const room = this.room;
    this.room = undefined;
    void room?.disconnect();
  }

  private forget() {
    this.turn++;
    this.hangUp();
    this.set({ knock: this.state.knock });
  }

  leave = () => {
    const { call } = this.state;
    this.forget();
    // If this doesn't arrive, the server sees after a while that the person is gone
    if (call) officeService.leave(call.workspaceSlug, call.roomId).catch(() => undefined);
  };

  /** Stops waiting for an answer */
  endKnock = () => this.set({ call: this.state.call });

  cancelKnock = () => {
    const { knock } = this.state;
    this.endKnock();
    if (knock) officeService.stopAsking(knock.workspaceSlug, knock.request.id).catch(() => undefined);
  };
}

export const call = new Call();

export const useCall = () => useSyncExternalStore(call.subscribe, call.get, call.get);
