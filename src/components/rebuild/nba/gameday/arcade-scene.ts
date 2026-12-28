/**
 * Rebuild NBA · Gameday — the arcade look of the court (docs/arcade-style.md), made by court3d.ts in one place when
 * `arcadeOn()`: the building, the floor, the hoops, the lights and the color finish. Loaded only then, so with the
 * switch off none of this is even downloaded.
 */
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";
import { EDGE } from "@/components/rebuild/athlete/edge";
import { ArcadeArena, type Mood } from "./arcade-arena";
import { room, styleOf, type Room } from "./arcade-light";
import { ArcadeHoops, layFloor, type FloorLight, type Shine } from "./arcade-floor";
import { colorsOf, letters, mixed, NIGHT, type ArcadeKit, type Colors } from "./arcade-kit";

export const ready = letters;
export { TallCamera, TILT } from "./arcade-camera";

/** The last pass for the arcade picture: strong clean color, no film. Whites roll off, corners go to night blue. */
export const ARCADE_FINISH = `varying vec2 vUv; uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform sampler2D c; uniform float k; uniform float e; uniform float n;
void main() {
  vec3 v = texture2D(t, vUv).rgb;
  v += (texture2D(a, vUv).rgb * 0.4 + texture2D(b, vUv).rgb * 0.42 + texture2D(c, vUv).rgb * 0.5) * k;
  v *= e;
  // Bright things keep their color: the whole color is squeezed, not each part of it.
  float p = max(v.r, max(v.g, v.b));
  float q = p < 0.7 ? p : 1.0 - 0.09 / (p - 0.7 + 0.3);
  v *= q / max(p, 1e-4);
  v = mix(v, vec3(q), 0.16 * smoothstep(1.2, 4.0, p));
  v = mix(v * 12.92, 1.055 * pow(max(v, 0.0), vec3(0.41667)) - 0.055, step(0.0031308, v));
  float l = dot(v, vec3(0.299, 0.587, 0.114));
  v = mix(vec3(l), v, 1.12);
  v = mix(v, v * v * (3.0 - 2.0 * v), 0.34);
  // Shade leans blue, light leans gold.
  v += vec3(-0.01, -0.008, 0.035) * (1.0 - smoothstep(0.0, 0.5, l)) + vec3(0.018, 0.008, -0.014) * smoothstep(0.5, 1.0, l);
  float r = length((vUv - 0.5) * vec2(1.0, 0.92));
  v *= mix(vec3(1.0), vec3(0.2, 0.15, 0.4), smoothstep(0.34, 0.8, r) * 0.85);
  v += (fract(sin(dot(gl_FragCoord.xy + n, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(v, 0.0, 1.0), 1.0);
}`;

export class ArcadeSet {
  readonly arena: ArcadeArena;
  readonly hoops: ArcadeHoops;
  readonly k: Colors;
  private badge: THREE.Mesh;
  private light: FloorLight & Room;
  private key: THREE.DirectionalLight;
  private sky: THREE.HemisphereLight;
  private back: THREE.DirectionalLight[] = [];
  private trash: { dispose(): void }[] = [];
  private bright: boolean;
  private keep = <T extends { dispose(): void }>(o: T): T => {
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
      shine: Shine;
      clock: THREE.CanvasTexture;
      shadow: THREE.MeshBasicMaterial;
    },
  ) {
    const k = (this.k = colorsOf(kit));
    this.bright = o.bright;
    const rm = room(k);
    const style = styleOf(kit.city + kit.name, k);
    this.arena = new ArcadeArena(kit, k, {
      away: colorsOf(away ?? kit),
      awayName: away?.name ?? "",
      awayAb: away?.ab ?? "",
      quiet: !away,
      bright: o.bright,
      room: rm,
      style,
    });
    if (!away) rm.uHouse.value = 1.3;
    const white = new THREE.Color("#ffffff");
    this.light = {
      ...rm,
      uPlay: { value: new THREE.Vector2(0, 20) },
      uSpot: { value: this.arena.spots },
      uSpotC: { value: [0, 1, 1, 0].map((i) => mixed(style.beams[i]!, white, 0.2)) },
      uSpill: { value: this.arena.spill },
      uLoud: { value: 0 },
    };
    this.badge = layFloor(scene, kit, k, style, this.light, o.shine, this.keep, o.aniso);
    this.hoops = new ArcadeHoops(
      kit,
      k,
      () => (this.bright ? 2 : 1),
      away ? o.clock : null,
      this.keep,
    );
    scene.add(this.arena.group, ...this.hoops.list.map((h) => h.group));

    // (The bright edge behind the men; dispose puts it out.)
    EDGE.uEdge.value.setRGB(0.14, 0.175, 0.245);
    // Lights on the players: one warm key, a violet shade, and two hard edges from behind so they jump off the floor.
    this.key = key;
    key.color.set("#fff1d6");
    key.intensity = 3.3;
    const sky = new THREE.HemisphereLight(0x9aa6ff, 0xffb27a, 1.6);
    sky.layers.enableAll();
    this.sky = sky;
    scene.add(sky);
    for (const [c, i] of [
      ["#bcd0ff", 3.6],
      ["#ffd2f0", 3.2],
    ] as const) {
      const l = new THREE.DirectionalLight(mixed(new THREE.Color(c), k.glow, 0.12), i);
      l.layers.enableAll();
      this.back.push(l);
      scene.add(l, l.target);
    }
    scene.fog = new THREE.Fog(mixed(NIGHT, k.haze, 0.6), 110, 330);

    // A soft dark patch where anything touches the floor.
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.72)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    o.shadow.map = this.keep(new THREE.CanvasTexture(cv));
    o.shadow.color.set("#1c0c33");
    o.shadow.opacity = 0.82;
    o.shadow.needsUpdate = true;
  }

  /** Lights hold their place in the picture, not in the building, so both baskets are lit the same. `turn` = the camera's. */
  frame(
    dt: number,
    clock: number,
    /** `tick`: how far the building's clock goes on with this picture (it is ticked here and nowhere else). */
    s: { x: number; z: number; end: number; turn: number; netT: number; mood: Mood; tick: number },
  ) {
    // The badge at center court turns with the camera, so it reads the right way up at both ends.
    this.badge.rotation.z = s.turn;
    const cs = Math.cos(s.turn);
    const sn = Math.sin(s.turn);
    const put = (l: THREE.DirectionalLight, x: number, y: number, z: number) => {
      l.position.set(x * cs + z * sn, y, s.z - x * sn + z * cs);
      l.target.position.set(0, 0, s.z);
    };
    put(this.key, 24, 36, 15);
    put(this.back[0]!, -26, 24, -34);
    put(this.back[1]!, 28, 20, -30);
    this.arena.follow(s.end, s.x, s.z);
    this.arena.mood = s.mood;
    this.arena.tick(s.tick, clock);
    // The show before the tip: the players are shapes with bright edges until the lights come up.
    const on = this.light.uCourt.value;
    this.key.intensity = 3.3 * on;
    this.sky.intensity = 1.6 * (0.25 + 0.75 * on);
    this.light.uPlay.value.set(s.x * 0.5, s.z);
    this.light.uLoud.value = this.arena.noise;
    this.hoops.tick(clock, s.end, s.netT);
  }

  plain() {
    this.bright = false;
    this.arena.plain();
  }

  dispose() {
    EDGE.uEdge.value.setRGB(0, 0, 0);
    this.arena.dispose();
    for (const t of this.trash) (t.dispose(), emptied(t));
  }
}
