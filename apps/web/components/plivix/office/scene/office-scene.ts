/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import {
  AmbientLight,
  CapsuleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import type { BufferGeometry, IUniform, Material } from "three";
import type { TRoomAccess, TRoomKind } from "@/services/office.service";
import { furnishLounge, lookOf } from "./furniture";
import type { TSeat, TWalls } from "./furniture";
import { TEAM_SIGN, planFloor } from "./layout";
import type { TFloorPlan, TOfficeStyle, TPlace } from "./layout";
import { furnish } from "./offices";
import { Shapes, blend } from "./shapes";

export type TSceneRoom = {
  id: string;
  owner_id: string | null;
  kind: TRoomKind;
  access: TRoomAccess;
  isOn: boolean;
  isHall: boolean;
  /** Offices of the same team stand together. Empty while there are no teams. */
  team?: string;
  style?: TOfficeStyle;
};
/** Someone in a room, or in front of its door */
export type TScenePerson = { id: string; roomId: string; isAtDoor?: boolean; isOwner?: boolean };
/** Where something of the page belongs on the floor, in pixels from the top left. `scale` is 1 at a normal size. */
export type TSpot = { x: number; y: number; scale: number; depth: number };

type TLook = {
  sky: string;
  ground: string;
  sun: string;
  sunPower: number;
  skyPower: number;
  ambient: number;
  floor: string;
  edge: string;
  walls: TWalls;
  /** How much of the day light a room keeps while nobody is in it */
  unlit: number;
  lamp: string;
  lampPower: number;
  glass: number;
  highlight: string;
};

const LOOKS: Record<"light" | "dark", TLook> = {
  light: {
    sky: "#ffffff",
    ground: "#cfc6ea",
    sun: "#fff3df",
    sunPower: 2,
    skyPower: 1.35,
    ambient: 0.35,
    floor: "#dcd6f0",
    edge: "#b9aee0",
    walls: { wall: "#f7f4fb", cap: "#3f3384", frame: "#5b4fa6" },
    unlit: 0.88,
    lamp: "#ffdba6",
    lampPower: 0.22,
    glass: 0.3,
    highlight: "#5b4bd6",
  },
  dark: {
    sky: "#8f8bb8",
    ground: "#1b1924",
    sun: "#a9b0ff",
    sunPower: 0.75,
    skyPower: 0.7,
    ambient: 0.22,
    floor: "#4a4660",
    edge: "#2f2c40",
    walls: { wall: "#8c86a8", cap: "#a79cf0", frame: "#7468c4" },
    unlit: 0.62,
    lamp: "#ffd09a",
    lampPower: 1,
    glass: 0.16,
    highlight: "#b9abff",
  },
};

const SHIRTS = ["#6d5fd3", "#c8694f", "#3f8f86", "#c79a3c", "#4f7fc4", "#a8568c", "#5f9152", "#7a6a5c"];
const TILT = { least: 0.62, most: 1.25, start: 0.93 };
const TURN = { least: -0.1, most: 0.95 };
const FIELD_OF_VIEW = 24;
/** A room gets at least this many pixels for each step of the floor, else the floor becomes taller than the page */
const LEAST_PIXELS = 30;
const GROW = 80;
const TALLEST = 6_000;
/** Graphics cards of phones draw no bigger pictures than this */
const MOST_DOTS = 4_096;
const MOVE = 900;
/** From the seat of a person to their face */
const FACE = new Vector3(0, 0.66, 0);
/** Half of a picture of a person at a normal size, with its border */
const FACE_PIXELS = 20;
/** Pixels between a name and the walls of its room */
const EDGE = 2;
/** The height of the walls */
const WALL_TOP = 1.4;
/** The part of the front of a room that is its door */
const DOOR_SIDE = 1.3;

type TRoomMesh = { place: TPlace; group: Group; seats: TSeat[]; lamp: IUniform<number>; target: number };
type TPersonMesh = { roomId: string; mesh: Mesh; from: Vector3; to: Vector3; since: number };

const ease = (share: number) => 1 - (1 - share) ** 3;

/** A material whose colors also get the light of one lamp, which costs less than a real light for each room */
const litBy = (at: Vector3, reach: number, look: TLook, lamp: IUniform<number>) => {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      lampAt: { value: at },
      reach: { value: reach },
      lampColor: { value: new Color(look.lamp).multiplyScalar(look.lampPower) },
      unlit: { value: look.unlit },
      lamp,
    });
    shader.vertexShader = `varying vec3 vPlace;\nvarying vec3 vFacing;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\nvPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvFacing = normalize(mat3(modelMatrix) * normal);"
    );
    shader.fragmentShader =
      `uniform vec3 lampAt;\nuniform float reach;\nuniform vec3 lampColor;\nuniform float unlit;\nuniform float lamp;\nvarying vec3 vPlace;\nvarying vec3 vFacing;\n${shader.fragmentShader}`.replace(
        "#include <opaque_fragment>",
        `vec3 toLamp = lampAt - vPlace;
        float near = 1.0 - smoothstep(0.4, reach, length(toLamp));
        float facing = 0.35 + 0.65 * max(dot(normalize(vFacing), normalize(toLamp)), 0.0);
        outgoingLight = outgoingLight * mix(unlit, 1.0, lamp) + diffuseColor.rgb * lampColor * near * facing * lamp;
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => "plivix-office";
  return material;
};

/** The office floor in 3D. It only draws when something changes, so that it costs nothing while nobody moves. */
export class OfficeScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 400);
  private floor = new Group();
  private rooms = new Map<string, TRoomMesh>();
  private people = new Map<string, TPersonMesh>();
  private frame?: Group;
  private body = new CapsuleGeometry(0.2, 0.3, 4, 14);
  private plan: TFloorPlan = { width: 1, depth: 1, places: [], lounges: [], zones: [] };
  private look = LOOKS.light;
  private built = "";
  /** The plan that people stand on now. On another one they don't walk, they are just there. */
  private stoodOn?: TFloorPlan;
  private seen: TSceneRoom[] = [];
  private colors: Record<string, string | undefined> = {};
  private size = { width: 1, height: 1 };
  /** Undefined until someone turns the floor. A narrow page has no space for a floor at an angle. */
  private turned?: number;
  private tilt = TILT.start;
  private request = 0;
  private lastFrame = 0;
  private marked?: string;

  constructor(
    private canvas: HTMLCanvasElement,
    /** Runs after each picture, to move the names and faces along */
    private onDraw: () => void,
    private isCalm: boolean
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.add(this.floor);
  }

  /** Chooses the number of columns, and gives back how tall the canvas has to be for rooms of a readable size */
  resize(width: number, height: number): number {
    if (!this.seen.length || width < 1) return height;
    let best = { columns: 2, pixels: 0 };
    this.size = { width, height };
    for (let columns = 2; columns <= 8; columns++) {
      this.plan = planFloor(this.seen, columns);
      const pixels = this.fit();
      if (pixels > best.pixels * 1.02) best = { columns, pixels };
    }
    // With many rooms the floor gets fewer columns and becomes taller than the page, which scrolls
    for (let { columns } = best; columns >= 2; columns--) {
      this.plan = planFloor(this.seen, columns);
      this.size.height = height;
      while (this.fit() < LEAST_PIXELS && this.size.height < TALLEST && this.isShort()) this.size.height += GROW;
      if (this.fit() >= LEAST_PIXELS) break;
    }
    this.camera.aspect = this.size.width / this.size.height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, MOST_DOTS / this.size.height));
    this.renderer.setSize(this.size.width, this.size.height, false);
    this.build();
    this.fit();
    this.draw();
    return this.size.height;
  }

  private get turn() {
    return this.turned ?? (this.size.width < 600 ? 0.03 : 0.26);
  }

  /** Whether more height would make the rooms bigger */
  private isShort() {
    const before = this.fit();
    this.size.height += GROW;
    const after = this.fit();
    this.size.height -= GROW;
    return after > before * 1.01;
  }

  setLook(isDark: boolean) {
    const look = isDark ? LOOKS.dark : LOOKS.light;
    if (look === this.look && this.scene.children.length > 1) return;
    this.look = look;
    this.scene.children.filter((child) => child !== this.floor).forEach((child) => this.scene.remove(child));
    this.scene.add(
      new HemisphereLight(look.sky, look.ground, look.skyPower),
      new AmbientLight("#ffffff", look.ambient)
    );
    const sun = new DirectionalLight(look.sun, look.sunPower);
    sun.castShadow = true;
    sun.name = "sun";
    this.scene.add(sun, sun.target);
    this.built = "";
  }

  setRooms(rooms: TSceneRoom[], colors: Record<string, string | undefined>) {
    this.seen = rooms;
    this.colors = colors;
  }

  /** Puts everyone in their place. Whoever was somewhere else walks over. */
  setPeople(people: TScenePerson[]) {
    const now = performance.now();
    const isMovedHouse = JSON.stringify(this.stoodOn) !== JSON.stringify(this.plan);
    this.stoodOn = this.plan;
    const taken = new Map<string, number>();
    const here = new Set<string>();
    people.forEach((person) => {
      const room = this.rooms.get(person.roomId);
      if (!room) return;
      const to = new Vector3();
      if (person.isAtDoor) to.set(room.place.x + room.place.width - 0.8, 0.06, room.place.z + room.place.depth + 0.55);
      else {
        // The first chair of an office is for its owner
        const isOffice = this.seen.some(({ id, owner_id }) => id === person.roomId && owner_id);
        const index = person.isOwner ? 0 : (taken.get(person.roomId) ?? (isOffice ? 1 : 0));
        if (!person.isOwner) taken.set(person.roomId, index + 1);
        const seat = room.seats[index];
        if (!seat) return;
        to.set(room.place.x + seat.x, seat.y, room.place.z + seat.z);
      }
      here.add(person.id);
      const known = this.people.get(person.id);
      if (known) {
        known.roomId = person.roomId;
        if (known.to.equals(to)) return;
        known.from.copy(known.mesh.position);
        known.to.copy(to);
        known.since = now;
        if (this.isCalm || isMovedHouse) known.mesh.position.copy(to);
        return;
      }
      const shirt = new MeshLambertMaterial({ color: SHIRTS[lookOf(person.id) % SHIRTS.length] });
      const mesh = new Mesh(this.body, shirt);
      mesh.castShadow = true;
      mesh.position.copy(to);
      this.scene.add(mesh);
      this.people.set(person.id, { roomId: person.roomId, mesh, from: to.clone(), to, since: 0 });
    });
    this.people.forEach(({ mesh }, id) => {
      if (here.has(id)) return;
      this.scene.remove(mesh);
      (mesh.material as Material).dispose();
      this.people.delete(id);
    });
    this.renderer.shadowMap.needsUpdate = true;
    this.draw();
  }

  /** Turns the lamps of rooms on or off */
  setLamps() {
    this.seen.forEach(({ id, isOn }) => {
      const room = this.rooms.get(id);
      if (room) room.target = isOn ? 1 : 0;
      if (room && this.isCalm) room.lamp.value = room.target;
    });
    this.draw();
  }

  /** Draws a line around a room */
  mark(id: string | undefined) {
    if (id === this.marked && !!this.frame === !!id) return;
    this.marked = id;
    if (this.frame) {
      this.scene.remove(this.frame);
      OfficeScene.clear(this.frame);
      this.frame = undefined;
    }
    const place = id ? this.rooms.get(id)?.place : undefined;
    if (place) {
      const shapes = new Shapes();
      const color = this.look.highlight;
      const { width, depth } = place;
      const thick = 0.09;
      for (const z of [-0.1, depth + 0.1]) shapes.box(color, [width + 0.2 + thick, 0.05, thick], [width / 2, 0.02, z]);
      for (const x of [-0.1, width + 0.1]) shapes.box(color, [thick, 0.05, depth + 0.2], [x, 0.02, depth / 2]);
      for (const x of [0, width]) shapes.box(color, [0.16, 0.055, depth + 0.16], [x, 1.36, depth / 2]);
      shapes.box(color, [width + 0.16, 0.055, 0.16], [width / 2, 1.36, 0]);
      this.frame = new Group();
      this.frame.add(new Mesh(shapes.build(), new MeshBasicMaterial({ vertexColors: true })));
      this.frame.position.set(place.x, 0, place.z);
      this.scene.add(this.frame);
    }
    this.draw();
  }

  /** The room at a point of the canvas */
  roomAt(x: number, y: number): string | undefined {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2), this.camera);
    // Halfway up the walls feels right for the floor as well as for the furniture
    const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -0.4), new Vector3());
    if (!hit) return undefined;
    return this.plan.places.find(
      (place) =>
        hit.x >= place.x &&
        hit.x <= place.x + place.width &&
        hit.z >= place.z - 0.2 &&
        hit.z <= place.z + place.depth + 0.3
    )?.id;
  }

  /** Looks at the floor from another side. Both numbers are pixels that a finger or the mouse moved. */
  orbit(x: number, y: number) {
    this.turned = Math.min(TURN.most, Math.max(TURN.least, this.turn - x * 0.005));
    this.tilt = Math.min(TILT.most, Math.max(TILT.least, this.tilt + y * 0.005));
    this.fit();
    this.draw();
  }

  /**
   * Where the middle of a name goes: on the glass at the front of its own room, or further in when the floor is turned
   * so far that the name would reach into another room. It keeps clear of the faces in the room.
   */
  signSpot(id: string, width: number, height: number): TSpot | undefined {
    const place = this.rooms.get(id)?.place;
    if (!place) return undefined;
    const at = (x: number, z: number, y = 0) => this.spot(new Vector3(place.x + x, y, place.z + z));
    const { width: right, depth } = place;
    // What is seen of a room ends at the top of its walls. One side wall hides a part of the floor, and the other one
    // is seen from the inside, where its front end is an edge too.
    const edges = [
      [at(0, 0, WALL_TOP), at(right, 0, WALL_TOP)],
      [at(right, 0, WALL_TOP), at(right, depth, WALL_TOP)],
      [at(right, depth), at(0, depth)],
      [at(0, depth, WALL_TOP), at(0, 0, WALL_TOP)],
      this.turn > 0 ? [at(0, depth), at(0, depth, WALL_TOP)] : [at(right, depth, WALL_TOP), at(right, depth)],
    ] as const;
    const [wide, high] = [width / 2 + EDGE, height / 2 + EDGE];
    /** How far the name is inside of the room, in pixels. Below 0 it reaches over a wall. */
    const room = ({ x, y }: TSpot) =>
      Math.min(
        ...edges.map(([from, to]) => {
          const [along, down] = [to.x - from.x, to.y - from.y];
          const reach = Math.abs(down) * wide + Math.abs(along) * high;
          return (along * (y - from.y) - down * (x - from.x) - reach) / Math.hypot(along, down);
        })
      );
    const faces = [...this.people.values()]
      .filter(({ roomId }) => roomId === id)
      .map(({ to }) => this.spot(to.clone().add(FACE)));
    /** How far the name is from the nearest face, in pixels. Below 0 it covers a part of the face. */
    const clear = ({ x, y }: TSpot) =>
      Math.min(
        ...faces.map((face) => {
          const radius = FACE_PIXELS * face.scale;
          return Math.max(Math.abs(face.x - x) - wide - radius, Math.abs(face.y - y) - high - radius);
        })
      );

    const middle = (right - DOOR_SIDE) / 2;
    let best: { spot: TSpot; fit: number } | undefined;
    for (let inwards = 0; inwards <= depth; inwards += 0.1)
      for (let aside = 0; aside <= right / 2; aside += 0.2)
        for (const x of aside ? [middle + aside, middle - aside] : [middle]) {
          const spot = at(x, depth - inwards);
          // To reach into another room is worse than to touch a face
          const fit = 4 * Math.min(room(spot), 0) + Math.min(clear(spot), 0);
          if (fit === 0) return spot;
          if (!best || fit > best.fit) best = { spot, fit };
        }
    return best?.spot;
  }

  /** Where the name of a team starts: on top of the wall behind its offices. `angle` is how the wall runs. */
  teamSpot(id: string): (TSpot & { angle: number }) | undefined {
    const zone = this.plan.zones.find((one) => one.id === id);
    if (!zone) return undefined;
    const [from, to] = [0.1, zone.width].map((x) =>
      this.spot(new Vector3(zone.x + x, WALL_TOP, zone.z + TEAM_SIGN - 0.1))
    );
    return { ...from!, angle: Math.atan2(to!.y - from!.y, to!.x - from!.x) };
  }

  /** How many pixels wide the part of a team is, for the length of its name */
  widthOfTeam(id: string): number {
    const zone = this.plan.zones.find((one) => one.id === id);
    return zone ? this.pixelsAcross(zone, zone.z) : 0;
  }

  /** Where the face of a person goes */
  faceSpot(id: string): TSpot | undefined {
    const person = this.people.get(id);
    return person && this.spot(person.mesh.position.clone().add(FACE));
  }

  /** How many pixels wide a room is, for the length of its name */
  widthOf(id: string): number {
    const place = this.rooms.get(id)?.place;
    return place ? this.pixelsAcross(place, place.z + place.depth) : 0;
  }

  private pixelsAcross(place: TPlace, z: number): number {
    const [left, right] = [place.x, place.x + place.width].map((x) => this.spot(new Vector3(x, 0, z)));
    return Math.hypot(right!.x - left!.x, right!.y - left!.y);
  }

  private spot(at: Vector3): TSpot {
    const depth = at.distanceTo(this.camera.position);
    const pixels = this.size.height / (2 * depth * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));
    const { x, y } = at.project(this.camera);
    return {
      x: ((x + 1) / 2) * this.size.width,
      y: ((1 - y) / 2) * this.size.height,
      scale: Math.min(1.25, Math.max(0.62, pixels / 56)),
      depth,
    };
  }

  /** Moves the camera so that the whole floor is in the picture. Gives back the pixels of one step on the floor. */
  private fit(): number {
    const { width, depth } = this.plan;
    const { width: wide, height: high } = this.size;
    const { camera } = this;
    camera.aspect = wide / high;
    const [side, top, bottom] = [Math.min(20, wide * 0.02), 14, 84];
    // The free part of the picture, from -1 to 1
    const free = {
      left: -1 + (2 * side) / wide,
      right: 1 - (2 * side) / wide,
      low: -1 + (2 * bottom) / high,
      up: 1 - (2 * top) / high,
    };
    const direction = new Vector3(
      Math.sin(this.turn) * Math.cos(this.tilt),
      Math.sin(this.tilt),
      Math.cos(this.turn) * Math.cos(this.tilt)
    );
    const corners = [0, width].flatMap((x) =>
      [0, depth].flatMap((z) => [-0.3, z === 0 ? 1.4 : 0.6].map((y) => new Vector3(x, y, z)))
    );
    const target = new Vector3(width / 2, 0, depth / 2);
    let distance = Math.max(width, depth) * 2.6;
    for (let step = 0; step < 14; step++) {
      camera.position.copy(target).addScaledVector(direction, distance);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const seen = corners.map((corner) => corner.clone().project(camera));
      const xs = seen.map(({ x }) => x);
      const ys = seen.map(({ y }) => y);
      const [left, right, low, up] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const grow = Math.max((right - left) / (free.right - free.left), (up - low) / (free.up - free.low));
      const half = distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360);
      const [toSide, toUp] = [new Vector3(), new Vector3()];
      camera.matrixWorld.extractBasis(toSide, toUp, new Vector3());
      target.addScaledVector(toSide, ((left + right - free.left - free.right) / 2) * half * camera.aspect);
      target.addScaledVector(toUp, ((low + up - free.low - free.up) / 2) * half);
      distance *= grow;
    }
    return high / (2 * distance * Math.tan((FIELD_OF_VIEW * Math.PI) / 360));
  }

  /** Makes the rooms again when one was added, or its door or place changed */
  private build() {
    const key = JSON.stringify([
      this.plan,
      this.seen.map(({ id, kind, access, isOn, isHall, style }) => [id, kind, access, isOn, isHall, style]),
      this.look.floor,
      this.colors,
    ]);
    if (key === this.built) return;
    this.built = key;
    const lamps = new Map([...this.rooms].map(([id, { lamp }]) => [id, lamp.value]));
    OfficeScene.clear(this.floor);
    this.rooms.clear();
    const { look, plan } = this;

    const base = new Shapes();
    base.soft(look.edge, [plan.width, 0.3, plan.depth], [plan.width / 2, -0.32, plan.depth / 2], 0.14);
    base.box(look.floor, [plan.width - 0.3, 0.02, plan.depth - 0.3], [plan.width / 2, -0.02, plan.depth / 2]);
    plan.zones.forEach(({ id, x, z, width, depth }) => {
      const color = this.colors[id];
      if (!color) return;
      base.box(blend(look.floor, color, 0.3), [width, 0.01, depth], [x + width / 2, 0, z + depth / 2]);
    });
    plan.lounges.forEach(({ x, z, width }) => base.at(x, z, 0, () => furnishLounge(base, width)));
    this.add(this.floor, base.build(), new MeshLambertMaterial({ vertexColors: true }));

    this.plan.places.forEach((place) => {
      const room = this.seen.find(({ id }) => id === place.id)!;
      const shapes = { solid: new Shapes(), screen: new Shapes(), glass: new Shapes() };
      const seats = furnish(shapes, look.walls, {
        ...room,
        width: place.width,
        depth: place.depth,
        color: this.colors[room.team ?? ""],
      });
      const group = new Group();
      group.position.set(place.x, 0, place.z);
      const target = room.isOn ? 1 : 0;
      const lamp = { value: this.isCalm ? target : (lamps.get(place.id) ?? 0) };
      const lampAt = new Vector3(place.x + place.width / 2, 2, place.z + place.depth / 2);
      this.add(
        group,
        shapes.solid.build(),
        litBy(lampAt, Math.max(4.2, Math.hypot(place.width, place.depth) * 0.75), look, lamp)
      );
      this.add(
        group,
        shapes.screen.build(),
        new MeshBasicMaterial({ vertexColors: true, color: room.isOn ? "#ffffff" : "#8a8794" }),
        false
      );
      this.add(
        group,
        shapes.glass.build(),
        new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: look.glass, depthWrite: false }),
        false
      );
      this.floor.add(group);
      this.rooms.set(place.id, { place, group, seats, lamp, target });
    });

    const sun = this.scene.getObjectByName("sun") as DirectionalLight | undefined;
    if (sun) {
      const reach = Math.hypot(plan.width, plan.depth) / 2 + 1;
      sun.target.position.set(plan.width / 2, 0, plan.depth / 2);
      sun.position.copy(sun.target.position).add(new Vector3(-0.55, 1.5, 0.75).multiplyScalar(reach));
      Object.assign(sun.shadow.camera, {
        left: -reach,
        right: reach,
        top: reach,
        bottom: -reach,
        near: 0.1,
        far: reach * 4,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 0.03;
      sun.shadow.radius = 3;
    }
    this.renderer.shadowMap.needsUpdate = true;
    const marked = this.marked;
    this.mark(undefined);
    this.mark(marked);
  }

  private add(group: Group, geometry: BufferGeometry | undefined, material: Material, hasShadow = true) {
    if (!geometry) {
      material.dispose();
      return;
    }
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = hasShadow;
    mesh.receiveShadow = hasShadow;
    group.add(mesh);
  }

  private static clear(group: Group) {
    group.traverse((child) => {
      if (!(child instanceof Mesh)) return;
      (child.geometry as BufferGeometry).dispose();
      (child.material as Material).dispose();
    });
    group.clear();
  }

  private draw() {
    if (!this.request) this.request = requestAnimationFrame(this.paint);
  }

  private paint = (now: number) => {
    this.request = 0;
    const passed = Math.min(50, now - this.lastFrame);
    this.lastFrame = now;
    let isMoving = false;
    this.rooms.forEach((room) => {
      const left = room.target - room.lamp.value;
      if (!left) return;
      const step = passed / 450;
      room.lamp.value = Math.abs(left) <= step ? room.target : room.lamp.value + Math.sign(left) * step;
      isMoving = true;
    });
    this.people.forEach(({ mesh, from, to, since }) => {
      if (mesh.position.equals(to)) return;
      const share = Math.min(1, (now - since) / MOVE);
      mesh.position.lerpVectors(from, to, ease(share));
      // Over the walls
      if (share < 1) mesh.position.y += Math.sin(Math.PI * ease(share)) * 1.5;
      else mesh.position.copy(to);
      this.renderer.shadowMap.needsUpdate = true;
      isMoving = true;
    });
    this.renderer.render(this.scene, this.camera);
    this.onDraw();
    if (isMoving) this.draw();
  };

  dispose() {
    cancelAnimationFrame(this.request);
    OfficeScene.clear(this.floor);
    this.people.forEach(({ mesh }) => (mesh.material as Material).dispose());
    if (this.frame) OfficeScene.clear(this.frame);
    this.body.dispose();
    this.renderer.dispose();
  }
}
