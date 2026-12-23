/**
 * Career · Football world — the gear the player model doesn't draw itself (visor, mouthpiece, eye black, neck roll,
 * back plate, towel, hand warmer, arm and leg sleeves, bands, elbow pads, ankle tape and spats), hung on his joints
 * through the engine's hook (components/rebuild/gameday/gear3d.ts). The slots and options are lib/career/nfl/world/
 * gear.ts. The model draws the helmet, cage, jersey, pants, gloves, socks and shoes and takes `gloveC`, `sockC` and
 * `shoeC` from the outfit itself.
 *
 * Joint space (gear3d.ts): +y up the bone, limbs hang down −y, the face looks toward −z. Units: he is about 1.85 tall.
 */
import * as THREE from "three";
import type { GearCtx, GearParts } from "@/components/rebuild/gameday/gear3d";

const UPPER = 0.29;
const FORE = 0.3;
const SHIN = 0.44;

export function dressCareerPlayer(parts: GearParts, ctx: GearCtx): () => void {
  const made: (THREE.BufferGeometry | THREE.Material)[] = [];
  const meshes: THREE.Object3D[] = [];
  const pick = (k: string) => ctx.pick[k];
  const color = (k: string, fallback: string) => {
    const v = pick(k);
    return v && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  };
  const mat = (hex: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, ...o });
    made.push(m);
    return m;
  };
  const put = (on: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    made.push(geo);
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    on.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  /** A band around a limb: radius, from y0 down to y1 (y1 < y0). */
  const ring = (on: THREE.Object3D, r: number, y0: number, y1: number, m: THREE.Material) => put(on, new THREE.CylinderGeometry(r, r * 0.96, Math.abs(y0 - y1), 12, 1, true), m, 0, (y0 + y1) / 2, 0);
  const s = ctx.big ? 1.12 : 1;
  const band = color("bandColor", ctx.colors.trim);
  const sleeve = color("sleeveColor", "#17181c");

  // ---- head
  const visor = pick("visor");
  if (visor && visor !== "none") {
    const tint: Record<string, Partial<THREE.MeshStandardMaterialParameters> & { color: string }> = {
      clear: { color: "#dfe8ee", transparent: true, opacity: 0.22, roughness: 0.05 },
      smoke: { color: "#1b1e22", transparent: true, opacity: 0.82, roughness: 0.08 },
      mirror: { color: "#7fa7c9", metalness: 1, roughness: 0.08 },
      gold: { color: "#d4a838", metalness: 1, roughness: 0.12 },
    };
    const t = tint[visor] ?? tint["smoke"];
    if (t) put(parts.head, visorShape(), mat(t.color, t));
  }
  if (pick("mouth") === "hang") put(parts.head, new THREE.BoxGeometry(0.03, 0.05, 0.012), mat(color("mouthColor", "#ffffff"), { roughness: 0.4 }), 0.035, -0.17, -0.236);
  const eye = pick("eyeBlack");
  if (eye && eye !== "none") {
    const w = eye === "wide" ? 0.04 : eye === "paint" ? 0.03 : 0.022;
    const m = mat("#0c0c0d", { roughness: eye === "paint" ? 0.3 : 0.8 });
    for (const x of [-0.042, 0.042]) put(parts.head, new THREE.BoxGeometry(w, 0.012, 0.004), m, x, -0.012, -0.172);
  }

  // ---- torso
  if (pick("neck") === "roll" || pick("neck") === "collar") {
    const g = pick("neck") === "collar" ? new THREE.TorusGeometry(0.13 * s, 0.045, 8, 18) : new THREE.TorusGeometry(0.12 * s, 0.035, 8, 18);
    const m = put(parts.torso, g, mat(ctx.colors.trim), 0, 0.68, 0.02);
    m.rotation.x = Math.PI / 2;
  }
  const plate = pick("backPlate");
  if (plate && plate !== "none") put(parts.torso, new THREE.BoxGeometry(0.2 * s, plate === "high" ? 0.12 : 0.08, 0.02), mat(ctx.colors.jersey), 0, plate === "high" ? 0.36 : 0.22, 0.165 * s);
  const towel = pick("towel");
  if (towel && towel !== "none") {
    const at: Record<string, [number, number]> = { front: [0, -0.16], left: [-0.15, -0.08], right: [0.15, -0.08], back: [0, 0.16] };
    const [x, z] = at[towel] ?? [0, -0.16];
    put(parts.pelvis, new THREE.BoxGeometry(0.1, 0.26, 0.008), mat(color("towelColor", "#ffffff"), { roughness: 0.95 }), x * s, -0.1, z * s);
  }
  if (pick("warmer") === "warmer") put(parts.pelvis, new THREE.BoxGeometry(0.24 * s, 0.1, 0.07), mat("#1b1d22", { roughness: 0.9 }), 0, 0.06, -0.15 * s);

  // ---- arms
  for (const side of [0, 1] as const) {
    const L = side === 0 ? "L" : "R";
    const sl = pick(`sleeve${L}`);
    const sm = mat(sleeve, { roughness: 0.75 });
    if (sl === "full" || sl === "half") ring(parts.upperArm[side], 0.052 * s, -0.1, -UPPER, sm);
    if (sl === "full" || sl === "shooter") ring(parts.forearm[side], 0.046 * s, 0, -FORE + 0.02, sm);
    const bi = pick(`bicep${L}`);
    if (bi === "band" || bi === "double") {
      const m = mat(band);
      ring(parts.upperArm[side], 0.058 * s, -0.15, -0.18, m);
      if (bi === "double") ring(parts.upperArm[side], 0.058 * s, -0.2, -0.225, m);
    }
    const wr = pick(`wrist${L}`);
    if (wr && wr !== "none") {
      const tall = wr === "thick" ? 0.06 : wr === "coach" ? 0.08 : 0.03;
      ring(parts.forearm[side], (wr === "coach" ? 0.05 : 0.043) * s, -FORE + 0.04 + tall, -FORE + 0.04, mat(wr === "coach" ? "#16181c" : band));
    }
    const el = pick(`elbow${L}`);
    if (el && el !== "none") {
      const m = mat(el === "pad" ? ctx.colors.trim : sleeve, { roughness: 0.7 });
      if (el === "pad") put(parts.forearm[side], new THREE.SphereGeometry(0.05 * s, 10, 8), m, 0, -0.01, 0.025).scale.set(1, 0.9, 0.7);
      else ring(parts.forearm[side], 0.055 * s, 0.05, -0.08, m);
    }
  }

  // ---- legs
  const leg = color("legColor", "#17181c");
  for (const side of [0, 1] as const) {
    const L = side === 0 ? "L" : "R";
    const ls = pick(`legSleeve${L}`);
    if (ls === "calf" || ls === "full") ring(parts.shin[side], 0.058 * s, ls === "full" ? 0 : -0.08, -SHIN + 0.1, mat(leg, { roughness: 0.75 }));
    if (ls === "full" && pick("pants") === "above") ring(parts.thigh[side], 0.075 * s, -0.36, -0.46, mat(leg, { roughness: 0.75 }));
    const sp = pick("spats");
    if (sp === "tape" || sp === "both") ring(parts.shin[side], 0.047 * s, -SHIN + 0.08, -SHIN + 0.01, mat("#f2f2ee", { roughness: 0.9 }));
    if (sp === "spats" || sp === "both") put(parts.foot[side], new THREE.CylinderGeometry(0.052 * s, 0.06 * s, 0.08, 12, 1, true), mat(color("spatColor", "#ffffff"), { roughness: 0.55 }), 0, -0.02, -0.01);
  }

  return () => {
    for (const m of meshes) m.removeFromParent();
    for (const x of made) x.dispose();
  };
}

/** The model's own visor shape, a hair further out so it sits on the cage's inside. */
function visorShape(): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const N = 16;
  for (let i = 0; i <= N; i++) {
    const a = (i / N - 0.5) * 1.9;
    for (const [y, out] of [[0.052, 0.19], [0.008, 0.204], [-0.04, 0.2]] as const) pos.push(Math.sin(a) * out * 0.8, y, -Math.cos(a) * out);
    if (i < N) {
      const k = i * 3;
      idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
