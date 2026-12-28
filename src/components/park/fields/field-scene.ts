/**
 * Park · fields — football's places, as ROUGHS (Dec 25, 2026): three fields to choose a direction from, not finished
 * work. A field stands where the arcade stadium does: it IS today's arena (arcade-stadium.ts) with the stands taken
 * out of sight, the grass repainted, and its own surroundings put round the same field, so today's football is played
 * on it untouched and nothing shared is changed. When a direction is chosen each field becomes its own file, loaded
 * only when it is picked, and stops paying for a stadium it doesn't show (docs/park-courts.md).
 *
 * Football's world is in yards; everything here is built in feet, as the courts are, inside a group a third the size.
 * In those feet the sidelines are x = ±60, the goal lines z = 0 and z = -300, the end lines z = 30 and z = -330.
 */
import * as THREE from "three";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { make as lotMake } from "./lot";
import { make as roofMake } from "./roof";
import { make as sandMake } from "./sand";
import {
  at,
  Baker,
  chunk,
  col,
  cones,
  dots,
  dress,
  Mass,
  mixed,
  People,
  roll,
  sky,
  solid,
  TAU,
  type Keep,
  type Person,
} from "../courts/kit";

export type FieldId = "lot" | "sand" | "roof";
/** `hour` = which of the arena's hours lights the players there (arcade-hours.ts). */
export const FIELDS: Record<FieldId, { name: string; line: string; hour: string }> = {
  lot: {
    name: "The Lot",
    line: "A marked-out car park at night between two rows of shops, under four floodlights.",
    hour: "night",
  },
  sand: {
    name: "The Sand",
    line: "A field raked into the beach, the sea down one side, huts and palms down the other.",
    hour: "golden",
  },
  roof: {
    name: "The Roof",
    line: "Turf laid on top of a tower at dusk, the city standing all round it.",
    hour: "dusk",
  },
};

/** The field a place is built round, in yards: between the goal lines, and across. */
export interface FieldSize {
  len: number;
  wid: number;
  /** The game's yard at the place's near goal line (football Park plays on the game's yards 50 to 100). None = 0. */
  from?: number;
}
/** The pieces of a place that are part of the game and can be left out (the Lot: its fence, its two cars). */
export interface FieldPieces {
  fence?: boolean;
  cars?: boolean;
}
/** What a finished place hands back: how it is told things. A rough hands back nothing. */
export interface FieldPlace {
  people?: People;
  /** It has laid its own ground: the arena's is put out of sight with the stands. */
  ownGround?: boolean;
  /** Where the play is, in the place's own feet, so its light can go with it. */
  play?(x: number, z: number): void;
  setKit?(kit: Kit): void;
  celebrate?(text: string, color: string): void;
  /** `at` = where on the field it happened, in the place's own feet (across, along). */
  event?(ev: string, at?: [number, number]): void;
  /** Where the sun stands for the men's shadows, in the game's yards (a place with its own arena; else the hour's). */
  sun?: [number, number, number];
  /** The score, and the down and yards to go (0 = between downs). */
  score?(home: number, away: number, down: number, toGo: number): void;
  /** What a hit throws up off this ground, as a color (the stadium's is grass). */
  dust?: number;
  tick?(clock: number, hype: number): void;
  /** Once a frame: where the camera is, in the place's own feet. Whatever it has gone behind is left out of the picture. */
  seen?(eye: THREE.Vector3): void;
  noAir?(): void;
  thin?(part: number): void;
}
interface Look {
  /** The field's two tones, and what lies round it (for a place that keeps the arena's ground). */
  grassA: string;
  grassB: string;
  walk: string;
  fog: [string, number, number];
  make(
    g: THREE.Group,
    keep: Keep,
    t: { value: number },
    size: FieldSize,
    lite: boolean,
    pieces: FieldPieces,
  ): FieldPlace | void;
}

type Box = (
  m: Mass,
  w: number,
  h: number,
  d: number,
  c: THREE.Color,
  x: number,
  y: number,
  z: number,
  o?: { r?: number; rx?: number; ry?: number; glow?: boolean },
) => void;
const boxer =
  (bk: Baker): Box =>
  (m, w, h, d, c, x, y, z, o = {}) =>
    void m.add(
      chunk(w, h, d, o.r ?? 0.2),
      o.glow ? c : bk.lit(c),
      at(x, y, z, o.rx ?? 0, o.ry ?? 0),
    );
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A flat piece of ground. */
const floor = (
  m: Mass,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  c: THREE.Color,
  c2 = c,
) => void m.quad(V(x0, y, z0), V(x1, y, z0), V(x1, y, z1), V(x0, y, z1), c, c2);

/** People down both sidelines, facing the field. `rows` = how far out each row is and how high its feet are. */
function sideline(
  rows: { x: number; y: number; pose: 0 | 1 | 2; ground?: boolean; step: number; near: number }[],
  team: THREE.Color,
  beach: boolean,
  seed: number,
): Person[] {
  const rnd = roll(seed);
  const all: Person[] = [];
  for (const s of [-1, 1])
    for (const r of rows)
      for (let z = 26, i = 0; z > -326; z -= r.step, i++) {
        if (rnd() < 0.14) continue;
        const [shirt, legs] = dress(rnd, team, 0.15, beach ? 0.9 : 0.85, beach);
        all.push({
          x: s * r.x + (rnd() - 0.5) * 0.8,
          y: r.y,
          z: z + (rnd() - 0.5) * 1.2,
          turn: -s * (Math.PI / 2) + (rnd() - 0.5) * 0.6,
          shirt,
          legs,
          k: 0.45 + rnd() * 0.55,
          pose: r.pose,
          size: 0.88 + rnd() * 0.24,
          far: i % r.near !== 0,
          ...(r.ground ? { ground: true } : {}),
        });
      }
  return all;
}

/** A palm: fat rings up a leaning trunk and a crown of drooping fronds. */
export function palm(
  m: Mass,
  bk: Baker,
  rnd: () => number,
  x: number,
  z: number,
  tall: number,
  lean: number,
) {
  const trunk = col("#b98a58");
  for (let i = 0; i < 6; i++) {
    const u = i / 6;
    m.add(
      new THREE.CylinderGeometry(0.62 - u * 0.2, 0.74 - u * 0.2, tall / 6 + 0.1, 7),
      bk.lit(i % 2 ? trunk : mixed(trunk, col("#7a5632"), 0.4)),
      at(x + lean * u * u * 5, tall * (u + 0.5 / 6), z, 0, 0, -lean * u * 0.5),
    );
  }
  const [cx, cy] = [x + lean * 5, tall];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + rnd();
    const len = 9 + rnd() * 3;
    for (let s = 0; s < 3; s++) {
      const [r0, r1] = [(s / 3) * len, ((s + 1) / 3) * len];
      const drop = (r: number) => 1.6 - (r / len) ** 2 * 6;
      const p = (r: number, side: number) =>
        V(
          cx + Math.cos(a) * r - Math.sin(a) * side,
          cy + drop(r),
          z + Math.sin(a) * r + Math.cos(a) * side,
        );
      const wide = (r: number) => 1.5 * Math.sin(Math.min(1, r / len + 0.12) * Math.PI);
      const green = bk.at(col(i % 2 ? "#2f9a3c" : "#49b848"), cx, cy, z, 0, 1, 0);
      m.quad(
        p(r0, -wide(r0)),
        p(r0, wide(r0)),
        p(r1, wide(r1)),
        p(r1, -wide(r1)),
        green,
        green.clone().multiplyScalar(0.8),
      );
    }
  }
}

// ── the Sand ────────────────────────────────────────────────────────────────

const DAY_HAZE = col("#cfe6f4");
export const LOOKS: Record<FieldId, Look> = {
  lot: {
    grassA: "#2c2f48",
    grassB: "#272a42",
    walk: "#1c1d34",
    fog: ["#191338", 160, 620],
    make: lotMake,
  },
  sand: {
    grassA: "#ecd9a8",
    grassB: "#e4cf9a",
    walk: "#ecd9a8",
    fog: ["#cfe6f4", 320, 1500],
    make: sandMake,
  },
  roof: {
    grassA: "#4f9a48",
    grassB: "#3f8a3e",
    walk: "#8a8f9c",
    fog: ["#8a4f78", 260, 1300],
    make: roofMake,
  },
};
/** A rough's people, so the arena can move them. */
const crowds = new WeakMap<THREE.Group, People>();

/** What of today's arena a field leans on (all of it is there; only this much is named). */
interface ArenaLike {
  stadium: {
    group: THREE.Group;
    setKit(kit: Kit): void;
    tick(clock: number, hype: number): void;
    celebrate(text: string, color: string): void;
  };
  over: THREE.Group;
  rings: { group: THREE.Object3D };
  sparks: {
    emit(x: number, y: number, z: number, ...rest: unknown[]): void;
    burst(x: number, y: number, z: number, ...rest: unknown[]): void;
  };
  shine(l: unknown, scene: THREE.Scene, flash: number, color: THREE.Color): void;
  event(ev: string, sim: unknown): void;
  level(n: number, high: number, wide?: number): void;
}

/**
 * Today's arena as a Park field. `Base` is arcade-stadium.ts's `Arena`; what comes back is made and called the same
 * way. `size` = the field the place is built round (today's game plays on 100 by 40 yards whatever is asked for here:
 * a shorter one is for looking at the place as Park football will have it).
 */
export function fieldArena<T extends new () => object>(
  Base: T,
  id: FieldId,
  size: FieldSize = { len: 100, wid: 40 },
  lite = false,
  pieces: FieldPieces = {},
): T {
  const look = LOOKS[id];
  const B = Base as unknown as new () => ArenaLike;
  class ParkField extends B {
    private parkT = { value: 0 };
    private parkFog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
    private park = new THREE.Group();
    private place: FieldPlace;
    private trash: { dispose(): void }[] = [];
    constructor() {
      super();
      const me = this as unknown as {
        ground: THREE.ShaderMaterial;
        party?: { group: THREE.Object3D };
      };
      const ground = me.ground;
      const sg = this.stadium.group;
      this.park.scale.setScalar(1 / 3);
      const place = (this.place =
        look.make(this.park, (o) => (this.trash.push(o), o), this.parkT, size, lite, pieces) ?? {});
      // The stands, the boards, the sky and the posts go out of sight. The field itself stays, in the place's own
      // paint, unless the place has laid its own ground.
      const strip = () => {
        sg.traverse((o) => {
          const m = o as THREE.Mesh;
          const draws = m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine;
          if (!draws || (m.material === ground && !place.ownGround)) return;
          let p: THREE.Object3D | null = o;
          while (p && p !== this.park) p = p.parent;
          if (!p) o.visible = false;
        });
        const u = ground.uniforms;
        (u["uGrassA"]!.value as THREE.Color).set(look.grassA);
        (u["uGrassB"]!.value as THREE.Color).set(look.grassB);
        (u["uWalk"]!.value as THREE.Color).set(look.walk);
        u["uMow"]!.value = 0;
        u["uSnow"]!.value = 0;
        u["uWet"]!.value = 0;
      };
      const set = this.stadium.setKit.bind(this.stadium);
      this.stadium.setKit = (kit) => {
        set(kit);
        strip();
        place.setKit?.(kit);
      };
      const tick = this.stadium.tick.bind(this.stadium);
      this.stadium.tick = (clock, hype) => {
        tick(clock, hype);
        this.parkT.value = clock;
        if (place.tick) place.tick(clock, hype);
        else crowds.get(this.park)?.tick(clock, Math.min(1, hype), 0);
      };
      const cheer = this.stadium.celebrate.bind(this.stadium);
      this.stadium.celebrate = (text, color) => {
        cheer(text, color);
        place.celebrate?.(text, color);
      };
      for (const c of this.over.children)
        if (c !== this.rings.group && c !== me.party?.group) c.visible = false;
      // What a hit throws up is the place's own ground, not turf: no clods of grass, and its own color.
      const party = (me as unknown as { party?: { dust(...a: unknown[]): void } }).party;
      if (party && place.dust !== undefined) {
        const dust = party.dust.bind(party);
        party.dust = (now, x, z, count, size, _clods, way, _tint, high) =>
          dust(now, x, z, (count as number) + 4, size, 0, way ?? [0, 0], place.dust, high ?? 0);
      }
      // Sparks that belong to a stadium's upper deck (phones, fireworks) have nowhere to be here.
      const [emit, burst] = [
        this.sparks.emit.bind(this.sparks),
        this.sparks.burst.bind(this.sparks),
      ];
      this.sparks.emit = (x, y, z, ...r) => void (y < 9 && emit(x, y, z, ...r));
      this.sparks.burst = (x, y, z, ...r) => void (y < 9 && burst(x, y, z, ...r));
      sg.add(this.park);
      strip();
    }
    override shine(l: unknown, scene: THREE.Scene, flash: number, color: THREE.Color) {
      super.shine(l, scene, flash, color);
      scene.fog = this.parkFog;
    }
    override event(ev: string, sim: unknown) {
      super.event(ev, sim);
      // (Where the ball is, in the place's feet: the field's own x from its middle, and yards down from the near goal line.)
      const s = sim as { ball?: { x: number; y: number }; o?: { los: number } } | null;
      this.place.event?.(
        ev,
        s?.ball && s.o ? [(s.ball.x - 20) * 3, -(s.ball.y + s.o.los) * 3] : undefined,
      );
    }
    /** The score and the down, for the place's board (stage3d.ts passes it on; the stadium has no such call). */
    setScore(home: number, away: number, down = 0, toGo = 0) {
      this.place.score?.(home, away, down, toGo);
    }
    /** A phone that can't keep up: what is in the air goes first, then half the people. */
    override level(n: number, high: number, wide?: number) {
      super.level(n, high, wide);
      if (n >= 2) this.place.noAir?.();
      if (n >= 3) this.place.thin?.(0.55);
    }
  }
  return ParkField as unknown as T;
}
