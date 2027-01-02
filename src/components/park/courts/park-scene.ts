/**
 * Park · courts — a Park place in the game's own drawing. It stands exactly where the arcade arena's set does
 * (nba/gameday/arcade-scene.ts: same names, same calls), so court3d.ts can be handed this instead and the game on it is
 * today's. Pick the place first (`choose`), then `ready()` brings in that place's file and no other.
 */
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import { EDGE } from "@/components/rebuild/athlete/edge";
import { colorsOf, finish, letters, softDot, type ArcadeKit, type Colors, type Keep } from "./kit";
import { parkCourt } from "@/lib/park/court";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { heatOf } from "./heat-light";
import type { FloorShine } from "./ground";
import type { Hoops } from "./hoop";
import type { Lights, Made, Mood, PlaceCtx, Spot } from "./spot";

export { TallCamera, TILT } from "@/components/rebuild/nba/gameday/arcade-camera";

export type PlaceId = "cage" | "shore" | "gym";
export const PLACES: Record<
  PlaceId,
  { name: string; line: string; load: () => Promise<{ make(ctx: PlaceCtx): Made; FINISH: string; FINISH_NIGHT?: string }> }
> = {
  cage: {
    name: "The Cage",
    line: "A fenced court at night where the city crosses. Squads against the boss teams.",
    load: () => import("./cage"),
  },
  shore: {
    name: "The Shore",
    line: "Sunny courts by the water. Three on three, winner stays.",
    load: () => import("./shore"),
  },
  gym: {
    name: "The Old Gym",
    line: "Brick, banners and a floor with history. Five on five pickup.",
    load: () => import("./gym"),
  },
};

let id: PlaceId = "cage";
let lite = false;
let made: { make(ctx: PlaceCtx): Made; FINISH: string; FINISH_NIGHT?: string } | null = null;
/** The last pass for the chosen place (court3d.ts asks for it under the arena's name). */
export let ARCADE_FINISH = finish({
  cool: "-0.01, -0.008, 0.035",
  warm: "0.018, 0.008, -0.014",
  edge: "0.2, 0.15, 0.4",
  edgeK: 0.85,
  sat: 1.12,
  punch: 0.34,
});

/** Which place the next court is, and whether this phone gets the lighter build of it. */
export function choose(place: PlaceId, light = false) {
  if (place !== id) made = null;
  id = place;
  lite = light;
}
export async function ready(): Promise<void> {
  const [m] = await Promise.all([PLACES[id].load(), letters()]);
  made = m;
  ARCADE_FINISH = (parkCourt()?.night && m.FINISH_NIGHT) || m.FINISH;
}

const EMBER = new THREE.Color("#ffb070");
const FLAME = new THREE.Color("#ff5a22");
/** The thin edge behind the men while it burns (added light: dark enough not to haze a white shirt). */
const WARM = new THREE.Color(0.5, 0.2, 0.05);

export class ParkSet {
  private readonly hot = heatOf(arcadeOn());
  private readonly edge = new THREE.Color();
  readonly arena: Spot;
  readonly hoops: Hoops;
  readonly k: Colors;
  private lights: Lights;
  private key: THREE.DirectionalLight;
  private keyI: number;
  private sky: THREE.HemisphereLight;
  private back: THREE.DirectionalLight[] = [];
  private trash: { dispose(): void }[] = [];
  private keep: Keep = (o) => {
    this.trash.push(o);
    return o;
  };

  constructor(
    scene: THREE.Scene,
    key: THREE.DirectionalLight,
    kit: ArcadeKit,
    away: ArcadeKit | undefined,
    o: {
      bright: boolean;
      aniso: number;
      shine: FloorShine;
      clock: THREE.CanvasTexture;
      shadow: THREE.MeshBasicMaterial;
    },
  ) {
    if (!made) throw new Error("park place not loaded: call ready() first");
    // The place is its owner's, not the home team's: a boss team's court wears the boss's name and colors, whoever
    // plays on it. (The players' own kits are the game's and are not touched.)
    const boss = parkCourt()?.owner;
    const own: ArcadeKit = boss
      ? { c: boss.c, c2: boss.c2, ab: boss.ab, city: "Home Court", name: boss.name }
      : kit;
    const k = (this.k = colorsOf(own));
    const m = made.make({
      kit: own,
      k,
      away: away ? colorsOf(away) : null,
      bright: o.bright,
      lite,
      aniso: lite ? Math.min(2, o.aniso) : o.aniso,
      shine: o.shine,
      keep: this.keep,
      scene,
      row: parkCourt()?.row ?? 0,
      night: !!parkCourt()?.night,
    });
    this.arena = m.spot;
    this.hoops = m.hoops;
    const L = (this.lights = m.lights);
    scene.add(m.spot.group, ...m.hoops.list.map((h) => h.group));

    this.key = key;
    key.color.set(L.key.c);
    key.intensity = this.keyI = L.key.i;
    const sky = (this.sky = new THREE.HemisphereLight(L.sky.up, L.sky.down, L.sky.i));
    sky.layers.enableAll();
    scene.add(sky);
    for (const b of L.back) {
      const l = new THREE.DirectionalLight(b.c, b.i);
      l.layers.enableAll();
      this.back.push(l);
      scene.add(l, l.target);
    }
    // (A place without haze gets one that starts beyond everything: the same picture point for point, and the players'
    // paint, seconds of work for a phone, is the one already built on a place that has haze, not another.)
    scene.fog = L.fog
      ? new THREE.Fog(L.fog.c, L.fog.near, L.fog.far)
      : new THREE.Fog(0x000000, 1e9, 2e9);
    this.edge.setRGB(...(L.edge ?? [0, 0, 0])).multiplyScalar(0.5); // (half: at full it hazed white shirts over)
    EDGE.uEdge.value.copy(this.edge);
    o.shadow.map = softDot(this.keep);
    o.shadow.color.set(L.blob.c);
    o.shadow.opacity = L.blob.a;
    o.shadow.needsUpdate = true;
  }

  /** `turn` = the camera's: lamps hold their place in the picture so both baskets are lit alike; a sun stays put. */
  frame(
    dt: number,
    clock: number,
    s: { x: number; z: number; end: number; turn: number; netT: number; mood: Mood },
  ) {
    const L = this.lights;
    const cs = L.fixed ? 1 : Math.cos(s.turn);
    const sn = L.fixed ? 0 : Math.sin(s.turn);
    const put = (l: THREE.DirectionalLight, [x, y, z]: [number, number, number]) => {
      l.position.set(x * cs + z * sn, y, s.z - x * sn + z * cs);
      l.target.position.set(0, 0, s.z);
    };
    put(this.key, L.key.at);
    this.back.forEach((l, i) => put(l, L.back[i]!.at));
    this.arena.follow(s.end, s.x, s.z);
    this.arena.mood = s.mood;
    this.arena.turn = s.turn;
    this.arena.tick(dt, clock);
    const on = 1 - s.mood.show * 0.74;
    // A squad on fire: the light on the players goes to embers with the ground.
    const heat = this.arena.heat;
    const glow = this.hot;
    this.key.color.set(L.key.c).lerp(EMBER, heat * glow.key);
    this.back.forEach((l, i) => l.color.set(L.back[i]!.c).lerp(FLAME, heat * glow.back));
    if (glow.edge) EDGE.uEdge.value.copy(this.edge).lerp(WARM, heat * glow.edge);
    this.key.intensity = this.keyI * on;
    this.sky.intensity = L.sky.i * (0.25 + 0.75 * on);
    this.hoops.tick(clock, s.end, s.netT);
  }

  plain() {
    this.arena.plain();
  }

  dispose() {
    EDGE.uEdge.value.setRGB(0, 0, 0);
    this.arena.dispose();
    for (const t of this.trash) (t.dispose(), emptied(t));
  }
}
/** (The name court3d.ts knows it by.) */
export { ParkSet as ArcadeSet };
