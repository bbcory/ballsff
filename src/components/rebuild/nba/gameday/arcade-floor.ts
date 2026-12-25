/**
 * Rebuild NBA · Gameday — the arcade floor and hoop (arcade-scene.ts): big clean planks, a painted lane, fat lines, the
 * team's badge, and a sheen that is a soft glow and never a mirror. The hoop is chunky and rounded with a lit edge.
 * Same floor in feet as court3d.ts; nothing here decides anything.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CORNER_Y, CT } from "@/lib/rebuild/nba/play/court";
import {
  at,
  badge,
  canvas,
  css,
  INK,
  Mass,
  mixed,
  NIGHT,
  roll,
  speed,
  TAU,
  word,
  type ArcadeKit,
  type Colors,
} from "./arcade-kit";

const FX0 = -10;
const FX1 = 60;
const FY0 = -11;
const PX = 24;
/** The lit boards stand here: this far from the middle across, and this far past the baselines. */
export const BOARD_X = 30.6;
export const BOARD_Z = 10.6;

type Keep = <T extends { dispose(): void }>(o: T) => T;

function paintHalf(kit: ArcadeKit, k: Colors): HTMLCanvasElement {
  const [cv, c] = canvas((FX1 - FX0) * PX, (CT.half - FY0) * PX);
  const px = (x: number) => (x - FX0) * PX;
  const py = (y: number) => (y - FY0) * PX;
  const box = (x0: number, y0: number, x1: number, y1: number) =>
    c.fillRect(px(x0), py(y0), (x1 - x0) * PX, (y1 - y0) * PX);
  const rnd = roll(11);
  const white = "#fffaf0";

  // The apron: the team's color, faster toward the corners.
  c.fillStyle = css(mixed(k.main, k.deep, 0.6));
  c.fillRect(0, 0, cv.width, cv.height);
  speed(c, 0, 0, cv.width, (0 - FY0) * PX, css(mixed(k.main, k.deep, 0.82)), 3.4 * PX, 0.5);

  // Planks: wide, long, a few clean tones, one soft light edge each.
  const planks = (x0: number, x1: number, tones: string[]) => {
    const bw = 25 / 28;
    for (let x = x0, i = 0; x < x1 - 0.01; x += bw, i++) {
      let y = -rnd() * 11;
      let was = -1;
      while (y < CT.half) {
        const len = 8 + rnd() * 6;
        let t = Math.floor(rnd() * tones.length);
        if (t === was) t = (t + 1) % tones.length;
        was = t;
        const a = Math.max(0, y);
        const b = Math.min(CT.half, y + len);
        if (b > a) {
          c.fillStyle = tones[t]!;
          c.fillRect(px(x), py(a), bw * PX + 1, (b - a) * PX + 1);
          c.fillStyle = "rgba(255,236,190,0.2)";
          c.fillRect(px(x) + 2, py(a), 2.5, (b - a) * PX);
          c.fillStyle = "rgba(104,40,8,0.34)";
          c.fillRect(px(x), py(b) - 2, bw * PX, 2);
        }
        y += len;
      }
      c.fillStyle = "rgba(104,40,8,0.3)";
      c.fillRect(px(x) - 0.5, py(0), 1.6, CT.half * PX);
    }
  };
  const inside = () => {
    const a0 = Math.atan2(CORNER_Y - CT.rimY, CT.corner);
    c.moveTo(px(CT.rimX + CT.corner), py(0));
    c.lineTo(px(CT.rimX + CT.corner), py(CORNER_Y));
    c.arc(px(CT.rimX), py(CT.rimY), CT.arc * PX, a0, Math.PI - a0);
    c.lineTo(px(CT.rimX - CT.corner), py(0));
  };
  c.save();
  planks(0, CT.w, ["#e09850", "#d88e46", "#e6a25b", "#dc944b"]);
  c.beginPath();
  inside();
  c.closePath();
  c.clip();
  planks(0, CT.w, ["#f6bd6c", "#f0b360", "#fac87c", "#f3b866"]);
  c.restore();

  // The lane: deep team color with chevrons running at the rim, framed in the trim.
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  const lane = c.createLinearGradient(0, py(0), 0, py(CT.ftY));
  lane.addColorStop(0, css(mixed(k.lane, NIGHT, 0.25)));
  lane.addColorStop(1, css(mixed(k.lane, k.main, 0.12)));
  c.fillStyle = lane;
  box(L0, 0, L1, CT.ftY);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.fillStyle = css(mixed(k.lane, k.main, 0.12));
  c.fill();
  c.save();
  c.beginPath();
  c.rect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.clip();
  c.lineWidth = 1.15 * PX;
  c.lineJoin = "miter";
  for (let i = 0; i < 3; i++) {
    const y = 9.6 + i * 3.2;
    c.strokeStyle = `rgba(255,255,255,${0.15 - i * 0.03})`;
    c.beginPath();
    c.moveTo(px(L0 + 1.6), py(y + 3.4));
    c.lineTo(px(CT.rimX), py(y));
    c.lineTo(px(L1 - 1.6), py(y + 3.4));
    c.stroke();
  }
  c.restore();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.lineTo(px(CT.rimX - CT.restricted), py(CT.boardY));
  c.lineTo(px(CT.rimX + CT.restricted), py(CT.boardY));
  c.closePath();
  c.fillStyle = "rgba(18,15,51,0.34)";
  c.fill();
  c.strokeStyle = css(k.trim);
  c.globalAlpha = 0.9;
  c.lineWidth = 0.28 * PX;
  c.strokeRect(px(L0 + 0.62), py(-1), (L1 - L0 - 1.24) * PX, (CT.ftY + 0.38) * PX);
  c.globalAlpha = 1;

  // Lines, twice as wide as real ones.
  c.strokeStyle = white;
  c.lineWidth = 0.32 * PX;
  c.lineCap = "butt";
  c.strokeRect(px(0), py(0), CT.w * PX, CT.len * PX);
  c.strokeRect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.stroke();
  c.save();
  c.setLineDash([1.18 * PX, 1.18 * PX]);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, Math.PI, TAU);
  c.stroke();
  c.restore();
  c.beginPath();
  inside();
  c.lineWidth = 0.4 * PX;
  c.stroke();
  c.lineWidth = 0.32 * PX;
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.stroke();
  c.fillStyle = white;
  box(0, CT.half - 0.16, CT.w, CT.half);
  for (const y of [7, 8, 11, 14, 17])
    for (const s of [-1, 1])
      box(
        CT.rimX + s * (CT.laneHalf + 0.45) - 0.45,
        y - 0.16,
        CT.rimX + s * (CT.laneHalf + 0.45) + 0.45,
        y + 0.16,
      );

  // Round the floor: a white line, then one in the trim.
  c.strokeStyle = css(k.trim);
  c.lineWidth = 0.4 * PX;
  c.strokeRect(px(-0.82), py(-0.82), (CT.w + 1.64) * PX, (CT.len + 1.64) * PX);

  // Big words on the apron. The basket's foot stands in the middle of the baseline, so they sit either side of it.
  const ink = css(k.letter);
  word(c, kit.city.toUpperCase(), px(CT.rimX - 14.6), py(-3.9), 3.5 * PX, ink, {
    max: 21 * PX,
    out: INK,
    outW: 0.2,
  });
  word(c, kit.name.toUpperCase(), px(CT.rimX + 14.6), py(-3.9), 3.5 * PX, ink, {
    max: 21 * PX,
    out: INK,
    outW: 0.2,
  });
  for (const [x, turn, t] of [
    [-3.25, -Math.PI / 2, kit.name],
    [CT.w + 3.25, Math.PI / 2, kit.city],
  ] as const) {
    c.save();
    c.translate(px(x), py(27));
    c.rotate(turn);
    word(c, t.toUpperCase(), 0, 0, 3 * PX, ink, { max: 26 * PX, out: INK, outW: 0.2 });
    c.restore();
  }
  return cv;
}

/** Everything the floor's own drawing needs to know each frame. */
export interface FloorLight {
  /** Where the play is. */
  uPlay: { value: THREE.Vector2 };
  /** Where the four roaming lights land, and how strong they are (x, z, radius, strength). */
  uSpot: { value: THREE.Vector4[] };
  uSpotC: { value: THREE.Color[] };
  /** The boards' light on the apron. */
  uSpill: { value: THREE.Color };
  uLoud: { value: number };
}
export interface Shine {
  tRefl: { value: THREE.Texture | null };
  uRes: { value: THREE.Vector2 };
  uReflK: { value: number };
}

/** The floor's own light: flat paint, a warm lit side and a cool shade, a soft pool on the play. */
function floorPaint(m: THREE.MeshLambertMaterial, light: FloorLight, shine: Shine) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, light, shine);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFl = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFl;
        uniform vec2 uPlay; uniform vec4 uSpot[4]; uniform vec3 uSpotC[4]; uniform vec3 uSpill; uniform float uLoud;
        uniform sampler2D tRefl; uniform vec2 uRes; uniform float uReflK;`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 paint = diffuseColor.rgb;
          float sun = getShadowMask();
          // Bright where the play is, falling away to the night at the far ends.
          float far = length((vFl.xz - uPlay) * vec2(1.0, 0.8));
          float pool = 1.0 - smoothstep(12.0, 62.0, far);
          vec3 lit = mix(vec3(0.5, 0.45, 0.74), vec3(1.12, 1.04, 0.96), pool);
          vec3 shade = vec3(0.34, 0.24, 0.52);
          outgoingLight = paint * mix(shade * (0.55 + 0.6 * pool), lit, sun);
          for (int i = 0; i < 4; i++) {
            float d = length(vFl.xz - uSpot[i].xy) / uSpot[i].z;
            outgoingLight += (paint * 0.8 + 0.12) * uSpotC[i] * uSpot[i].w * (1.0 - smoothstep(0.55, 1.0, d));
          }
          // The boards light the apron in front of them.
          float edge = min(${BOARD_X.toFixed(1)} - abs(vFl.x), ${(CT.half + BOARD_Z).toFixed(1)} - abs(vFl.z - ${CT.half.toFixed(1)}));
          outgoingLight += uSpill * (0.3 + paint) * exp(-max(edge, 0.0) * 0.42) * (0.5 + uLoud * 0.7);
          // Varnish: long soft bars from the rig, and a blurred hint of whoever stands on it.
          vec3 v = normalize(cameraPosition - vFl);
          float fr = pow(1.0 - saturate(v.y), 3.0);
          vec2 up = vFl.xz - v.xz / max(v.y, 0.12) * 44.0;
          float bars = smoothstep(0.1, 1.0, 0.5 + 0.5 * cos(up.x * 0.2)) * smoothstep(0.0, 1.0, 0.5 + 0.5 * cos(up.y * 0.105));
          outgoingLight += vec3(1.0, 0.9, 0.78) * bars * (0.045 + fr * 0.16) * (0.35 + 0.65 * sun);
          if (uReflK > 0.0) {
            vec2 suv = gl_FragCoord.xy / uRes;
            suv.y = 1.0 - suv.y;
            vec3 rf = textureLod(tRefl, suv, 1.5).rgb * 0.55 + textureLod(tRefl, suv, 3.0).rgb * 0.45;
            outgoingLight = mix(outgoingLight, outgoingLight * 0.55 + min(rf, vec3(1.2)) * 0.8, uReflK * (0.1 + fr * 0.5) * smoothstep(0.02, 0.3, max(rf.r, max(rf.g, rf.b))));
          }
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => "nba-arcade-floor";
}

export function layFloor(
  scene: THREE.Object3D,
  kit: ArcadeKit,
  k: Colors,
  light: FloorLight,
  shine: Shine,
  keep: Keep,
  aniso: number,
) {
  const tex = (cv: HTMLCanvasElement) => {
    const t = keep(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const geo = keep(new THREE.PlaneGeometry(FX1 - FX0, CT.half - FY0));
  const mat = keep(new THREE.MeshLambertMaterial({ map: tex(paintHalf(kit, k)), fog: false }));
  floorPaint(mat, light, shine);
  for (const far of [false, true]) {
    const o = new THREE.Mesh(geo, mat);
    o.rotation.set(-Math.PI / 2, 0, far ? Math.PI : 0);
    o.position.set(0, 0, far ? CT.len - (FY0 + CT.half) / 2 : (FY0 + CT.half) / 2);
    o.receiveShadow = true;
    scene.add(o);
  }
  // The badge at center court, bigger than the circle it sits in.
  const [cv, c] = canvas(1024, 1024);
  c.translate(512, 512);
  badge(c, 500, kit, k);
  const bm = keep(
    new THREE.MeshLambertMaterial({
      map: tex(cv),
      transparent: true,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  floorPaint(bm, light, shine);
  const b = new THREE.Mesh(keep(new THREE.PlaneGeometry(18, 18)), bm);
  b.rotation.x = -Math.PI / 2;
  b.position.set(0, 0.012, CT.half);
  b.receiveShadow = true;
  b.renderOrder = -1;
  scene.add(b);
  return b;
}

// ── the hoop ────────────────────────────────────────────────────────────────

export interface ArcadeHoop {
  group: THREE.Group;
  rim: THREE.Group;
}

export class ArcadeHoops {
  readonly list: ArcadeHoop[] = [];
  private nets: { t: THREE.IUniform; w: THREE.IUniform }[] = [];
  private edges: THREE.MeshBasicMaterial[] = [];
  private edgeC: THREE.Color;
  private hit = new THREE.Color(1, 1, 1);

  constructor(
    kit: ArcadeKit,
    private readonly k: Colors,
    private readonly bright: () => number,
    clock: THREE.CanvasTexture | null,
    keep: Keep,
  ) {
    this.edgeC = mixed(k.glow, new THREE.Color("#ffffff"), 0.72);
    const hard = new Mass();
    const pad = k.main;
    const dark = new THREE.Color("#26235c");
    const white = new THREE.Color("#f4f3ff");
    const box = (
      w: number,
      h: number,
      d: number,
      r: number,
      c: THREE.Color,
      x: number,
      y: number,
      z: number,
      rx = 0,
    ) => hard.add(new RoundedBoxGeometry(w, h, d, 3, r), c, at(x, y, z, rx));
    // The foot, the padded stand with its stripes, the post, the arm.
    box(5.2, 0.7, 6, 0.3, dark, 0, 0.4, -7);
    box(4.2, 4.6, 4.6, 0.75, pad, 0, 2.7, -6.9);
    box(4.34, 0.34, 4.74, 0.16, k.trim, 0, 4.1, -6.9);
    box(4.34, 0.34, 4.74, 0.16, k.trim, 0, 1.25, -6.9);
    box(1.7, 5, 1.7, 0.5, white, 0, 7, -6.9);
    box(1.84, 0.4, 1.84, 0.18, pad, 0, 7.6, -6.9);
    box(1.84, 0.4, 1.84, 0.18, pad, 0, 6.6, -6.9);
    box(1.15, 1.15, 7.6, 0.4, pad, 0, 10.4, -3.2, -0.3);
    box(0.7, 0.7, 5, 0.3, dark, 0, 8.8, -3.7, -0.66);
    // Behind the glass, and the padding under it.
    box(1.5, 1.2, 0.5, 0.22, dark, 0, 11.1, CT.boardY - 0.5);
    box(6.7, 0.62, 0.62, 0.28, pad, 0, 8.9, CT.boardY);
    for (const s of [-1, 1]) box(0.62, 1.1, 0.62, 0.28, pad, s * 3.05, 9.25, CT.boardY);
    // The clock's case.
    box(3.1, 1.9, 0.9, 0.4, dark, 0, 13.85, CT.boardY - 0.25);
    const hardG = keep(hard.build());
    const hardM = keep(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0,
        envMapIntensity: 0.55,
      }),
    );

    const [cv, c] = canvas(512, 320);
    // Glass: a clean tint, two slashes of light, a heavy square.
    c.fillStyle = "rgba(150,205,255,0.17)";
    c.fillRect(0, 0, 512, 320);
    c.fillStyle = "rgba(255,255,255,0.15)";
    for (const [x, w] of [
      [70, 74],
      [168, 22],
    ] as const) {
      c.beginPath();
      c.moveTo(x, 320);
      c.lineTo(x + 170, 0);
      c.lineTo(x + 170 + w, 0);
      c.lineTo(x + w, 320);
      c.fill();
    }
    c.strokeStyle = "#ffffff";
    c.lineJoin = "round";
    c.lineWidth = 20;
    c.strokeRect(166, 158, 180, 126);
    c.strokeStyle = css(k.main);
    c.lineWidth = 7;
    c.strokeRect(166, 158, 180, 126);
    const glassT = keep(new THREE.CanvasTexture(cv));
    glassT.colorSpace = THREE.SRGBColorSpace;
    glassT.anisotropy = 4;
    const glassM = keep(
      new THREE.MeshBasicMaterial({
        map: glassT,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const glassG = keep(new THREE.PlaneGeometry(6.1, 3.6));

    const edge = new Mass();
    const one = new THREE.Color(1, 1, 1);
    for (const [w, h, x, y] of [
      [6.6, 0.3, 0, 12.62],
      [6.6, 0.3, 0, 9.22],
      [0.3, 3.6, -3.16, 10.9],
      [0.3, 3.6, 3.16, 10.9],
    ] as const)
      edge.add(new RoundedBoxGeometry(w, h, 0.36, 2, 0.14), one, at(x, y, CT.boardY));
    const edgeG = keep(edge.build());

    const [pc, p] = canvas(256, 256);
    p.translate(128, 128);
    p.fillStyle = css(k.main);
    p.fillRect(-128, -128, 256, 256);
    badge(p, 122, kit, k);
    const padT = keep(new THREE.CanvasTexture(pc));
    padT.colorSpace = THREE.SRGBColorSpace;
    const padM = keep(new THREE.MeshLambertMaterial({ map: padT }));
    const padG = keep(new THREE.CircleGeometry(1.18, 28));

    const ringG = keep(new THREE.TorusGeometry(CT.rimR + 0.05, 0.1, 10, 36).rotateX(Math.PI / 2));
    const neckG = keep(new RoundedBoxGeometry(0.62, 0.3, 0.75, 2, 0.12));
    const ringM = keep(
      new THREE.MeshStandardMaterial({
        color: 0xff5a10,
        emissive: 0xff3c00,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0,
      }),
    );
    const netG = keep(new THREE.CylinderGeometry(1, 1, 1, 24, 10, true));
    const netT = keep(new THREE.CanvasTexture(this.cords()));
    netT.colorSpace = THREE.SRGBColorSpace;
    netT.wrapS = THREE.RepeatWrapping;
    netT.anisotropy = 4;
    const clockG = keep(new THREE.PlaneGeometry(2.5, 1.35));
    const clockM = clock ? keep(new THREE.MeshBasicMaterial({ map: clock })) : null;
    if (clockM) this.clocks.push(clockM);

    for (const far of [false, true]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(hardG, hardM);
      body.castShadow = true;
      body.receiveShadow = true;
      const em = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      this.edges.push(em);
      const glass = new THREE.Mesh(glassG, glassM);
      glass.position.set(0, 10.92, CT.boardY);
      glass.renderOrder = 1;
      const logo = new THREE.Mesh(padG, padM);
      logo.position.set(0, 2.68, -4.58);
      const rim = new THREE.Group();
      rim.position.set(0, CT.rimH, CT.rimY);
      const ring = new THREE.Mesh(ringG, ringM);
      ring.castShadow = true;
      const t = { value: 9 };
      const w = { value: 0 };
      this.nets.push({ t, w });
      const net = new THREE.Mesh(netG, keep(this.netMat(netT, t, w)));
      net.frustumCulled = false;
      net.renderOrder = 2;
      rim.add(ring, net);
      const neck = new THREE.Mesh(neckG, ringM);
      neck.position.set(0, CT.rimH - 0.08, CT.boardY + 0.32);
      g.add(body, new THREE.Mesh(edgeG, em), glass, logo, rim, neck);
      if (clockM) {
        const f = new THREE.Mesh(clockG, clockM);
        f.position.set(0, 13.85, CT.boardY + 0.22);
        g.add(f);
      }
      if (far) {
        g.rotation.y = Math.PI;
        g.position.z = CT.len;
      }
      for (const o of [body, ring, neck]) o.layers.enable(1);
      this.list.push({ group: g, rim });
    }
  }
  private clocks: THREE.MeshBasicMaterial[] = [];

  /** Twelve fat cords crossing into diamonds. */
  private cords(): HTMLCanvasElement {
    const [cv, c] = canvas(512, 256);
    c.lineCap = "round";
    const draw = (ink: string, w: number) => {
      c.strokeStyle = ink;
      c.lineWidth = w;
      c.beginPath();
      const S = 512 / 8;
      for (let i = -3; i < 11; i++) {
        c.moveTo(i * S, -4);
        c.lineTo(i * S + S * 2, 252);
        c.moveTo(i * S, -4);
        c.lineTo(i * S - S * 2, 252);
      }
      c.moveTo(0, 6);
      c.lineTo(512, 6);
      c.stroke();
    };
    draw("#ffffff", 15);
    return cv;
  }

  private netMat(map: THREE.Texture, t: THREE.IUniform, w: THREE.IUniform) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { map: { value: map }, t, w, night: { value: NIGHT } },
      vertexShader: `uniform float t; uniform float w; varying vec2 vUv;
      void main() {
        vUv = uv;
        // 0 at the iron, 1 at the bottom.
        float d = 0.5 - position.y;
        float r = mix(${(CT.rimR + 0.02).toFixed(2)}, 0.44, pow(d, 0.7));
        // The ball goes down through it, then the bottom snaps up and settles.
        float ball = t * 5.5;
        r += 0.24 * exp(-pow((d - ball) * 3.4, 2.0)) * step(t, 0.5);
        float snap = exp(-t * 4.2) * sin(max(0.0, t - 0.1) * 20.0) * step(0.1, t);
        float len = 1.72 * (1.0 - snap * 0.42);
        r += snap * 0.2 * d;
        vec3 p = vec3(position.x * r, 0.0, position.z * r);
        p.y = -0.06 - d * len;
        p.x += (sin(w * 1.7) * 0.03 + snap * 0.16) * d * d;
        p.z += cos(w * 1.3) * 0.03 * d * d;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 night; varying vec2 vUv;
      void main() {
        if (texture2D(map, vUv).a < 0.42) discard;
        gl_FragColor = vec4(gl_FrontFacing ? vec3(0.98) : mix(night, vec3(0.75, 0.78, 1.0), 0.55), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
  }

  /** `t` = seconds since a make at the basket being attacked. */
  tick(clock: number, end: number, t: number) {
    const b = this.bright();
    this.nets.forEach((n, i) => {
      n.t.value = i === end ? t : 9;
      n.w.value = clock + i;
    });
    const f = Math.max(0, 1 - t / 0.9);
    this.edges.forEach((m, i) => {
      m.color.copy(this.edgeC);
      if (i === end) m.color.lerp(this.hit.copy(this.k.glow), f * 0.8);
      m.color.multiplyScalar(b > 1 ? 1.25 + (i === end ? f * 2.6 : 0) : 1);
    });
    for (const m of this.clocks) m.color.setScalar(b > 1 ? 1.6 : 1);
  }
}
