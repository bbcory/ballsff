/**
 * Park · fields — a place with an arena of its own (Dec 26, 2026). `fieldArena` in field-scene.ts builds today's whole
 * stadium and hides it; this builds only what the game needs on and over the field (the play art, the rings under the
 * men, sparks, dust and paper, the see-through for the man with the ball, the light and the finish for the place's hour)
 * and the place itself. Same names and calls as `Arena` in arcade-stadium.ts, so stage3d.ts plays on it untouched, and
 * that file is never loaded. Only for a place that lays its own ground (`ownGround`): today the Lot.
 *
 * Left out on purpose: the stands and their crowd, benches, boards and screens, the sky, searchlights, weather, the
 * goalposts, the chain crew and the officials (their groups are still handed over, empty, for the stage to move about).
 */
import * as THREE from "three";
import { byDay } from "./six";
import { EDGE } from "@/components/rebuild/athlete/edge";
import { HOURS, type Hour, type HourId } from "@/components/rebuild/gameday/arcade-hours";
import {
  ArcadeRibbons,
  ArcadeSparks,
  Party,
  Rings,
  type Shared,
} from "@/components/rebuild/gameday/arcade-marks";
import { HALF, lumOf, punch, teamsOf, type Teams } from "@/components/rebuild/gameday/arcade-paint";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { SeeMen } from "@/components/rebuild/gameday/see-men";
import {
  FIELDS,
  LOOKS,
  type FieldId,
  type FieldPieces,
  type FieldPlace,
  type FieldSize,
} from "./field-scene";

interface Lights {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
}
interface Man {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
interface PlaySim {
  ball: { x: number; y: number };
  o: { los: number };
  result?: { defTd?: boolean } | null;
  carrier(): Man | null | undefined;
  byId: Map<string, Man>;
}
const WHITE = new THREE.Color("#f4f6ff");

/** The last step of the picture, for the place's hour (as arcade-stadium.ts has it; it must begin with this `q` line). */
const finishOf = (h: Hour) => {
  const v = (c: readonly number[]) => `vec3( ${c.map((x) => x.toFixed(3)).join(", ")} )`;
  return `
  vec2 q = vUv - 0.5; float edge = dot( q, q );
  c *= expo * 0.94; c = mix( c, c * ${v(h.finish.dark)} * 0.34, smoothstep( 0.16, 0.6, edge ) * 0.7 );
  c = max( c, 0.0 ); vec3 hi = 0.66 + 0.34 * ( 1.0 - exp( - ( c - 0.66 ) / 0.6 ) ); c = mix( c, hi, step( 0.66, c ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( ${v(h.finish.dark)}, vec3( 1.0 ), smoothstep( 0.0, 0.3, l ) );
  float gr = smoothstep( 0.0, 0.2, c.g - max( c.r, c.b ) ); c = mix( c, mix( vec3( l ), c, 0.86 ) * vec3( 1.02, 0.97, 0.98 ), gr );
  c = max( mix( vec3( l ), c, ${h.finish.color.toFixed(3)} ), 0.0 );
  c = clamp( c, 0.0, 1.0 ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
  c = mix( c, c * c * ( 3.0 - 2.0 * c ), ${h.finish.contrast.toFixed(3)} );`;
};

/** The class the stage makes in place of `Arena`. */
export function ownArena(
  id: FieldId,
  size: FieldSize = { len: 50, wid: 40 },
  lite = false,
  pieces: FieldPieces = {},
) {
  const look = LOOKS[id];
  return class OwnArena {
    over = new THREE.Group();
    rings: Rings;
    ribbons: ArcadeRibbons;
    sparks: ArcadeSparks;
    stadium: {
      group: THREE.Group;
      setKit(kit: Kit): void;
      tick(clock: number, hype: number): void;
      celebrate(text: string, color: string): void;
      dispose(): void;
    };
    pile = 0;
    focus = 50;
    across = 0;
    glow = 1;
    finish: string;
    readonly sunAt = new THREE.Vector3();
    sunAxes: readonly THREE.Vector3[] = [];
    readonly cold = false;
    private hour: Hour;
    private shared: Shared = {
      uTime: { value: 0 },
      uHype: { value: 0 },
      uFlash: { value: new THREE.Color(0, 0, 0) },
    };
    private high = { value: 700 };
    private party: Party;
    private group = new THREE.Group();
    private park = new THREE.Group();
    private parkT = { value: 0 };
    private day = id === "lot" && byDay();
    private fog = new THREE.Fog(this.day ? "#b4c6dc" : look.fog[0], this.day ? 320 : look.fog[1], this.day ? 1500 : look.fog[2]);
    private place: FieldPlace;
    private trash: { dispose(): void }[] = [];
    private teams: Teams | null = null;
    private kit: Kit | null = null;
    private now = 0;
    private turf = 0;
    private rain = 0;
    private paper: THREE.Color[] = [];
    private score: { x: number; z: number; e: number } | null = null;
    /** Anybody nearer than the man with the ball goes thin inside a soft oval round him: the stadium's own, not a copy. */
    private see = new SeeMen();

    constructor() {
      const set = (globalThis as { __HOUR?: HourId }).__HOUR;
      const h = (this.hour = HOURS[set ?? ((id === "lot" && byDay() ? "golden" : FIELDS[id].hour) as HourId)] ?? HOURS.night);
      this.finish = finishOf(h);
      this.glow = h.glow;
      // (Where the sun stands, and the two directions its shadows are snapped along.)
      this.rings = new Rings(this.shared);
      this.ribbons = new ArcadeRibbons(this.shared);
      this.sparks = new ArcadeSparks(this.shared, this.high);
      this.party = new Party(this.shared);
      this.over.add(this.rings.group, this.party.group);
      // Fireworks and phone lights belong to a stadium's upper deck: nothing above the fence here.
      const [emit, burst] = [
        this.sparks.emit.bind(this.sparks),
        this.sparks.burst.bind(this.sparks),
      ];
      this.sparks.emit = ((x: number, y: number, z: number, ...r: unknown[]) =>
        void (
          y < 9 && (emit as (...a: unknown[]) => void)(x, y, z, ...r)
        )) as typeof this.sparks.emit;
      this.sparks.burst = ((x: number, y: number, z: number, ...r: unknown[]) =>
        void (
          y < 9 && (burst as (...a: unknown[]) => void)(x, y, z, ...r)
        )) as typeof this.sparks.burst;
      this.park.scale.setScalar(1 / 3);
      // (Only the place moves to where the game plays; dust, rings and paper stay in the game's own yards.)
      this.park.position.z = -(size.from ?? 0);
      this.place =
        look.make(this.park, (o) => (this.trash.push(o), o), this.parkT, size, lite, pieces) ?? {};
      this.sunAt.set(...(this.place.sun ?? h.key.at));
      const m = new THREE.Matrix4().lookAt(
        this.sunAt,
        new THREE.Vector3(),
        new THREE.Vector3(0, 1, 0),
      );
      this.sunAxes = [
        new THREE.Vector3().setFromMatrixColumn(m, 0),
        new THREE.Vector3().setFromMatrixColumn(m, 1),
      ];
      this.group.add(this.park);
      this.stadium = {
        group: this.group,
        setKit: (kit) => {
          this.kit = kit;
          this.teams = teamsOf(kit);
          this.place.setKit?.(kit);
        },
        tick: (clock, hype) => this.tick(clock, hype),
        celebrate: (text, color) => this.celebrate(text, color),
        dispose: () => this.dispose(),
      };
    }

    /** The stage moves these about; nobody is drawn for them here. */
    crewOf() {
      const make = (n: number) =>
        Array.from({ length: n }, () => {
          const g = new THREE.Group();
          g.visible = false;
          this.over.add(g);
          return g;
        });
      return { sticks: make(2), refs: make(3) };
    }

    begin(clock: number) {
      this.ribbons.clock = clock;
      this.ribbons.begin();
      this.rings.begin();
    }
    end() {
      this.ribbons.end();
      this.rings.end();
    }

    /** What a hit throws up: the place's own ground, no clods of grass. */
    private dust(x: number, z: number, count: number, sz: number, way: [number, number] = [0, 0]) {
      this.party.dust(this.now, x, z, count + 4, sz, 0, way, this.place.dust ?? 0xf3e3b4, 0);
    }

    event(ev: string, sim: PlaySim) {
      const b = sim.ball;
      const [x, z] = [b.x - HALF, -b.y];
      const car = sim.carrier();
      const way: [number, number] = car ? [car.vx * 0.12, -car.vy * 0.12] : [0, 0];
      if (ev === "td") this.score = { x, z, e: sim.result?.defTd ? 1 : -1 };
      else if (ev === "pick" || ev === "fumble") {
        this.party.confetti(
          this.now,
          50,
          [x, 2, z],
          [0, 11, 0],
          0.5,
          [WHITE, new THREE.Color("#ff5a4a"), new THREE.Color("#ffd21f")],
          0.08,
          9,
        );
        this.dust(x, z, 9, 1.4);
      } else if (ev === "sack" || ev === "truck") this.dust(x, z, 13, 1.6);
      else if (ev === "broken" || ev === "pass" || ev === "run") this.dust(x, z, 9, 1);
      else if (ev.startsWith("ko:")) {
        const on = sim.byId.get(ev.split(":")[3] ?? "");
        this.dust(on ? on.x - HALF : x, on ? -on.y : z, 20, 2.1);
      } else if (ev === "juke" || ev === "spin" || ev === "ankles" || ev.startsWith("cut"))
        this.dust(x, z, 6, 1.05, [-way[0] * 2, -way[1] * 2]);
      else if (ev === "dive" || ev === "lunge" || ev.startsWith("catch:dive"))
        this.dust(x, z, 8, 1.2, way);
      // (For the place: where it happened, in its own feet from the middle of the field and the near goal line.)
      this.place.event?.(ev, [(b.x - HALF) * 3, -(b.y + sim.o.los - (size.from ?? 0)) * 3]);
    }

    private celebrate(text: string, color: string) {
      this.place.celebrate?.(text, color);
      const s = this.score;
      const t = this.teams;
      if (!s || !t) return;
      this.score = null;
      const c = new THREE.Color(color);
      const mine = lumOf(c) > 0.8 && this.kit ? punch(this.kit.dc) : c;
      this.paper = [
        mine,
        lumOf(t.home2) > 0.8 ? WHITE : t.home2,
        WHITE,
        new THREE.Color("#ffc928"),
      ];
      // Paper from both fences where he scored, and over him.
      for (const side of [-1, 1])
        this.party.confetti(
          this.now,
          80,
          [side * (size.wid / 2 + 1), 1, s.z],
          [-side * 14, 24, -s.e * 9],
          0.6,
          this.paper,
          0.5,
          10,
        );
      this.party.confetti(
        this.now,
        150,
        [s.x, 4.5, s.z - s.e * 6],
        [0, 4, 0],
        8,
        this.paper,
        0.35,
        6,
      );
      this.rain = 2.6;
    }

    private tick(clock: number, hype: number) {
      const dt = Math.max(0, Math.min(0.1, clock - this.now));
      // (The clock was put on, for a replay: no more paper comes down.)
      if (clock - this.now > 5) this.rain = 0;
      this.now = clock;
      this.shared.uTime.value = clock;
      this.shared.uHype.value = hype;
      this.parkT.value = clock;
      // (The stage keeps these at the camera's focus: yards along the field, and across at 0.6 of the way.)
      this.place.play?.((this.across / 0.6) * 3, -(this.focus - (size.from ?? 0)) * 3);
      this.place.tick?.(clock, hype);
      if (this.rain > 0) {
        this.rain -= dt;
        if (Math.floor(this.rain * 12) !== Math.floor((this.rain + dt) * 12))
          this.party.confetti(
            clock,
            11,
            [0, 17, (this.group.parent?.position.z ?? 0) - this.focus],
            [0, -1, 0],
            30,
            this.paper,
            0.1,
            4,
          );
      }
      this.party.tick(clock);
    }

    kick() {}
    breathe(_at: THREE.Vector3) {}
    /** The runner's feet: a small puff every few strides. */
    runner(x: number, y: number, speed: number, dt: number) {
      this.turf += dt * speed;
      if (this.turf < 2.7) return;
      this.turf = 0;
      if (speed > 4.5)
        this.party.dust(
          this.now,
          x - HALF,
          -y,
          1,
          0.5 + speed * 0.05,
          0,
          [0, 0],
          this.place.dust ?? 0xf3e3b4,
          0,
        );
    }

    seeThrough(bodies: THREE.Object3D) {
      this.see.learnAll(bodies);
    }
    private eye = new THREE.Vector3();
    watch(...a: Parameters<SeeMen["watch"]>) {
      this.see.watch(...a);
      // (The same once-a-frame call tells the place where the camera stands, in its own feet.)
      if (this.place.seen) this.place.seen(this.park.worldToLocal(this.eye.copy(a[3].position)));
    }

    /** Light for the men on the field: the hour's key, its colored shade, a bright edge from past the play. */
    shine(l: Lights, scene: THREE.Scene, flash: number, color: THREE.Color) {
      const { key, fill, rim } = this.hour;
      l.sun.color.set(key.color);
      l.sun.intensity = key.k;
      l.hemi.color.set(fill.sky).lerp(color, flash * 0.5);
      l.hemi.groundColor.set(fill.ground);
      l.hemi.intensity = fill.k + flash * 0.9;
      l.rim.color.set(rim.color);
      l.rim.intensity = rim.k;
      // The Lot at night: warm light on the men from the lamps overhead, a bright cool edge behind them and a little
      // more in their shadows. (Only they take these lights: the place is lit by its own paint.)
      if (this.day) {
        l.sun.color.set("#ffdca6");
        l.sun.intensity = key.k * 0.95;
        l.hemi.intensity *= 1.15;
        EDGE.uEdge.value.setRGB(0.3, 0.26, 0.2);
        EDGE.uEdgeDark.value = 0.8;
      } else if (id === "lot") {
        l.sun.color.set("#ffe0b0");
        l.sun.intensity = key.k * 0.98;
        l.rim.color.set("#cfe0ff");
        l.rim.intensity = rim.k * 1.35;
        l.hemi.intensity *= 1.2;
        // (A quarter weaker than the Cage's, athlete/edge.ts.)
        EDGE.uEdge.value.setRGB(0.45, 0.55, 0.75);
        EDGE.uEdgeDark.value = 0.67;
      }
      scene.environmentIntensity = 0.36;
      this.shared.uFlash.value.copy(color).multiplyScalar(flash * flash * 0.55);
      scene.fog = this.fog;
    }

    /** The score and the down, for the place's board. */
    setScore(home: number, away: number, down = 0, toGo = 0) {
      this.place.score?.(home, away, down, toGo);
    }

    /** A phone that can't keep up: what is in the air goes first, then half the people. */
    level(n: number, high: number, wide = high) {
      this.see.size(wide, high, n < 3);
      this.high.value = high * 0.62;
      if (n >= 2) this.place.noAir?.();
      if (n >= 3) this.place.thin?.(0.55);
    }

    private dispose() {
      EDGE.uEdge.value.setRGB(0, 0, 0);
      EDGE.uEdgeDark.value = 1;
      for (const root of [this.over])
        root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh && !(o as THREE.Points).isPoints) return;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
      this.sparks.points.geometry.dispose();
      (this.sparks.points.material as THREE.Material).dispose();
      this.ribbons.dispose();
      for (const t of this.trash) t.dispose();
    }
  };
}
