/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { orderBy } from "lodash-es";
import { observer } from "mobx-react";
import { useTheme } from "next-themes";
import { cn } from "@plane/utils";
import type { TRoom } from "@/services/office.service";
import { useCall } from "./call";
import { FloorDock } from "./floor-dock";
import { PersonAvatar } from "./parts";
import { OfficeScene } from "./scene/office-scene";
import type { TScenePerson, TSceneRoom, TSpot } from "./scene/office-scene";
import { useOffice } from "./use-office";
import { useOfficeTeams } from "./use-office-teams";
import { useRoomState } from "./use-room";

type Props = {
  workspaceSlug: string;
  onEdit: (room: TRoom) => void;
  onDelete: (room: TRoom) => void;
  /** The browser can't draw in 3D */
  onNo3D: () => void;
};

/** Moving the mouse less than this is a click */
const CLICK = 5;

/** The office as a floor to look at: lamps are on where someone is, and everyone sits in their room */
export const Floor3D = observer(function Floor3D({ workspaceSlug, onEdit, onDelete, onNo3D }: Props) {
  const data = useOffice(workspaceSlug);
  const { office, me, personName, roomName } = data;
  const byTeam = useOfficeTeams(workspaceSlug);
  const { knock } = useCall();
  const { resolvedTheme } = useTheme();
  const isDark = !!resolvedTheme?.includes("dark");
  const stateOf = useRoomState(data);
  const [selected, setSelected] = useState<string | undefined>();
  const [hovered, setHovered] = useState<string | undefined>();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [height, setHeight] = useState(0);

  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<OfficeScene>(undefined);
  const signs = useRef(new Map<string, HTMLElement>());
  const teamSigns = useRef(new Map<string, HTMLElement>());
  const faces = useRef(new Map<string, HTMLElement>());
  const drag = useRef<{ x: number; y: number; isMoving: boolean } | undefined>(undefined);

  // The same person stays in the same place on the floor, whoever comes and goes
  const sorted = orderBy(office?.rooms ?? [], [
    ({ owner_id }) => owner_id !== me,
    ({ owner_id, name }) => (owner_id ? personName(owner_id).toLowerCase() : name.toLowerCase()),
  ]);
  const teams = byTeam(sorted.filter(({ owner_id }) => owner_id));
  const isDivided = teams.some(({ id }) => id);
  const rooms = [...sorted.filter(({ owner_id }) => !owner_id), ...teams.flatMap(({ offices }) => offices)];
  // The first room to talk is where the whole team fits, and new ones are as big as other rooms
  const hall = office?.rooms.find(({ kind }) => kind === "team");
  const teamOf = (room: TRoom) => teams.find(({ offices }) => offices.includes(room));
  const sceneRooms: TSceneRoom[] = rooms.map((room) => ({
    id: room.id,
    owner_id: room.owner_id,
    kind: room.kind,
    access: room.access,
    isOn: !stateOf(room).isEmpty,
    isHall: room.id === hall?.id,
    team: isDivided ? teamOf(room)?.id : undefined,
    style: teamOf(room)?.style,
  }));
  const people: TScenePerson[] = rooms.flatMap((room) => {
    const { isOwnerAtDesk, visitors } = stateOf(room);
    return [
      ...(room.owner_id && isOwnerAtDesk ? [{ id: room.owner_id, roomId: room.id, isOwner: true }] : []),
      ...visitors.map((id) => ({ id, roomId: room.id })),
    ];
  });
  // Who knocks stands in front of the door
  const knocks = [
    ...(knock ? [knock.request] : []),
    ...(office?.requests ?? []).filter(({ to_id, status }) => !to_id && status === "waiting"),
  ];
  const seen: TScenePerson[] = people.map((person) => {
    const request = knocks.find(({ from_id }) => from_id === person.id);
    return request ? { id: person.id, roomId: request.room_id, isAtDoor: true } : person;
  });
  const colors = Object.fromEntries(teams.map(({ id, color }) => [id, color]));
  const key = JSON.stringify([sceneRooms, seen, colors]);

  useLayoutEffect(() => {
    const move = (element: HTMLElement, spot: TSpot | undefined, transform: (scale: number) => string) => {
      element.style.visibility = spot ? "visible" : "hidden";
      if (!spot) return;
      element.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px) ${transform(spot.scale)}`;
      element.style.zIndex = `${10_000 - Math.round(spot.depth * 20)}`;
    };
    const follow = () => {
      const now = scene.current;
      if (!now) return;
      signs.current.forEach((element, id) => {
        element.style.maxWidth = `${Math.max(72, now.widthOf(id) - 12)}px`;
      });
      // Reads all sizes before it moves anything, so that the browser measures the page once
      const spots = [...signs.current].map(([id, { offsetWidth, offsetHeight }]) =>
        now.signSpot(id, offsetWidth, offsetHeight)
      );
      [...signs.current.values()].forEach((element, index) =>
        move(element, spots[index], () => "translate(-50%, -50%)")
      );
      teamSigns.current.forEach((element, id) => {
        element.style.maxWidth = `${Math.max(72, now.widthOfTeam(id) - 6)}px`;
        const spot = now.teamSpot(id);
        // Along the wall, so that it never reaches over the rooms behind it
        move(element, spot, () => `rotate(${spot!.angle.toFixed(3)}rad) translate(0, -100%)`);
      });
      faces.current.forEach((element, id) =>
        move(element, now.faceSpot(id), (scale) => `translate(-50%, -50%) scale(${scale.toFixed(2)})`)
      );
    };
    try {
      scene.current = new OfficeScene(
        canvas.current!,
        follow,
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch {
      onNo3D();
      return;
    }
    const element = canvas.current!;
    // The browser took the graphics card away, which happens on weak devices
    element.addEventListener("webglcontextlost", onNo3D);
    const watcher = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: Math.floor(entry.contentRect.width), height: Math.floor(entry.contentRect.height) });
    });
    watcher.observe(box.current!);
    return () => {
      watcher.disconnect();
      element.removeEventListener("webglcontextlost", onNo3D);
      scene.current?.dispose();
      scene.current = undefined;
    };
    // oxlint-disable-next-line react/exhaustive-deps -- one scene for as long as the floor is shown
  }, []);

  useLayoutEffect(() => {
    const now = scene.current;
    if (!now || !size.width) return;
    now.setLook(isDark);
    now.setRooms(sceneRooms, colors);
    setHeight(now.resize(size.width, Math.max(size.height, 420)));
    now.setPeople(seen);
    now.setLamps();
    // oxlint-disable-next-line react/exhaustive-deps -- `key` has all of the rooms and people
  }, [key, size, isDark]);

  useEffect(() => {
    scene.current?.mark(hovered ?? selected);
  }, [hovered, selected, key, isDark]);

  const roomUnder = (event: PointerEvent) => {
    const area = canvas.current!.getBoundingClientRect();
    return scene.current?.roomAt(event.clientX - area.left, event.clientY - area.top);
  };

  const room = rooms.find(({ id }) => id === selected);

  return (
    <div
      ref={box}
      role="group"
      aria-label="Office floor"
      className="vertical-scrollbar scrollbar-sm h-full overflow-x-hidden overflow-y-auto"
      onKeyDown={(event) => {
        if (event.key === "Escape") setSelected(undefined);
      }}
    >
      <div className="relative min-h-full">
        <div
          role="presentation"
          className={cn("relative isolate touch-pan-y overflow-hidden select-none", hovered && "cursor-pointer")}
          style={{ height: height || undefined }}
          onPointerDown={(event) => {
            if (event.button === 0) drag.current = { x: event.clientX, y: event.clientY, isMoving: false };
          }}
          onPointerMove={(event) => {
            const from = drag.current;
            if (!from) {
              if (event.pointerType === "mouse") setHovered(roomUnder(event));
              return;
            }
            const [x, y] = [event.clientX - from.x, event.clientY - from.y];
            if (!from.isMoving && Math.hypot(x, y) < CLICK) return;
            if (!from.isMoving) event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, y: event.clientY, isMoving: true };
            setHovered(undefined);
            scene.current?.orbit(x, event.pointerType === "mouse" ? y : 0);
          }}
          onPointerUp={(event) => {
            if (drag.current && !drag.current.isMoving) setSelected(roomUnder(event));
            drag.current = undefined;
          }}
          onPointerCancel={() => (drag.current = undefined)}
          onPointerLeave={() => {
            setHovered(undefined);
            if (!drag.current?.isMoving) drag.current = undefined;
          }}
        >
          <canvas ref={canvas} aria-hidden="true" className="block size-full" />
          {seen.map(({ id }) => (
            <span
              key={id}
              aria-hidden="true"
              ref={(element) => {
                if (element) faces.current.set(id, element);
                else faces.current.delete(id);
              }}
              className="pointer-events-none invisible absolute top-0 left-0 rounded-full bg-surface-1 p-0.5 shadow-raised-200"
            >
              <PersonAvatar id={id} size="lg" />
              <span className="absolute -right-0.5 -bottom-0.5 rounded-full bg-surface-1 p-0.5">
                <span className="block size-2 rounded-full bg-success-primary" />
              </span>
            </span>
          ))}
          {isDivided &&
            teams.map(({ id, name, color }) => (
              <span
                key={id}
                ref={(element) => {
                  if (element) teamSigns.current.set(id, element);
                  else teamSigns.current.delete(id);
                }}
                className="pointer-events-none invisible absolute top-0 left-0 flex origin-top-left items-center gap-1.5 text-body-xs-semibold text-primary"
              >
                {color && (
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 rounded-full border border-strong"
                    style={{ backgroundColor: color }}
                  />
                )}
                <span className="truncate">{name}</span>
              </span>
            ))}
          <ul aria-label="Rooms and offices">
            {rooms.map((item) => {
              const { isEmpty, status, count } = stateOf(item);
              return (
                <li
                  key={item.id}
                  ref={(element) => {
                    if (element) signs.current.set(item.id, element);
                    else signs.current.delete(item.id);
                  }}
                  className="invisible absolute top-0 left-0 flex"
                >
                  <button
                    type="button"
                    aria-pressed={item.id === selected}
                    aria-label={`${roomName(item)}: ${status}`}
                    onPointerUp={(event) => {
                      // The floor below would choose the room behind this sign
                      event.stopPropagation();
                      if (!drag.current?.isMoving) setSelected(item.id);
                      drag.current = undefined;
                    }}
                    onClick={() => setSelected(item.id)}
                    className={cn(
                      "flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-caption-md-semibold shadow-raised-100 outline-none focus-visible:ring-2 focus-visible:ring-accent-strong",
                      item.id === selected
                        ? "border-accent-strong bg-accent-primary text-inverse"
                        : "border-subtle bg-surface-1 hover:border-strong",
                      item.id !== selected && (isEmpty ? "text-tertiary" : "text-primary")
                    )}
                  >
                    <span className="truncate">{roomName(item)}</span>
                    {count > 1 && <span className="shrink-0">{count}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
        <FloorDock
          workspaceSlug={workspaceSlug}
          room={room}
          onChoose={setSelected}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </div>
    </div>
  );
});
