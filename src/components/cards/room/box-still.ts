/**
 * The hobby box as a picture for the shelf: the same board, print and film as the box you
 * open, photographed once per kind. One lent drawing surface, given
 * back after; pictures are kept for the session. Loaded only when a shelf is on screen.
 */
import * as THREE from "three";

import { lendSurface, takeBack } from "@/components/rebuild/gameday/spare-surface";

import type { PackArtSpec } from "@/lib/card-art";
import { BOX3_D, BOX3_H, BOX3_W, drawBoxFace3, type BoxFace3 } from "@/lib/card-print3";
import { studioEnv } from "../stage/art-set";
import { loadOpeningArt } from "../stage/opening-art";
import { BoxFilm, foldedBoard } from "./box-parts";

export type BoxStillSpec = PackArtSpec & { size: number; hitLabel?: string | undefined; kindLabel?: string | undefined };
const done = new Map<string, Promise<string | null>>();
let line: Promise<unknown> = Promise.resolve();

/** A see-through PNG of the sealed box, or null when it can't be made. One at a time. */
export function boxStill(spec: BoxStillSpec, px: number): Promise<string | null> {
  const key = `${px}:${JSON.stringify(spec)}`, hit = done.get(key);
  if (hit) return hit;
  const p = line.then(() => shoot(spec, px)).catch(() => null);
  line = p; done.set(key, p);
  void p.then((u) => { if (!u) done.delete(key); });
  return p;
}

async function shoot(spec: BoxStillSpec, px: number): Promise<string | null> {
  const art = await loadOpeningArt();
  if (!art) return null;
  try { await document.fonts.ready; } catch { /* draw anyway */ }
  const r = lendSurface(); // (the picture is read in the same breath as it is drawn)
  const trash: Array<{ dispose: () => void }> = [];
  try {
    const color = new THREE.Color(spec.setColor), S = new THREE.Scene(), env = studioEnv(r, color); trash.push(env);
    r.setSize(px, Math.round(px * 0.9), false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    const W = 0.44, H = W * (BOX3_H / BOX3_W), D = W * (BOX3_D / BOX3_W), L = 0.05;
    const face = (f: BoxFace3) => {
      const fw = f === "side" ? BOX3_D : BOX3_W, fh = f === "lid" || f === "inside" ? BOX3_D : BOX3_H, k = Math.min(1, (px * 1.1) / BOX3_W), c = document.createElement("canvas"); c.width = Math.round(fw * k); c.height = Math.round(fh * k);
      const g = c.getContext("2d"); if (g) { g.scale(k, k); drawBoxFace3(g, { ...spec, hitLabel: spec.hitLabel ?? "" }, f); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshPhysicalMaterial({ map: t, color: 0x9a9a9a, roughness: 0.5, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.09, envMap: env, envMapIntensity: 0.8 }); trash.push(t, m); return m;
    };
    const edge = new THREE.MeshPhysicalMaterial({ color: color.clone().multiplyScalar(0.18).addScalar(0.012), roughness: 0.45, clearcoat: 0.8, envMap: env }), dark = new THREE.MeshBasicMaterial({ color: 0x050506 }); trash.push(edge, dark);
    const [fr, bk, sd, top] = [face("front"), face("back"), face("side"), face("lid")], tray = foldedBoard(W, H - L, D, 0.007, true), cap = foldedBoard(W + 0.009, L, D + 0.009, 0.007, false); trash.push(tray, cap);
    const box = new THREE.Group(); box.add(new THREE.Mesh(tray, [fr, bk, sd, edge, dark, dark])); const lid = new THREE.Mesh(cap, [fr, bk, sd, edge, dark, top]); lid.position.y = H - L; box.add(lid);
    const film = new BoxFilm(art, env, W + 0.016, H + 0.008, D + 0.016); box.add(film.group); trash.push(film);
    box.rotation.y = -0.5; box.position.y = -H / 2; S.add(box);
    const cam = new THREE.PerspectiveCamera(24, px / Math.round(px * 0.9), 0.1, 10); cam.position.set(0, 0.62, 1.34); cam.lookAt(0, -0.004, 0);
    r.render(S, cam);
    const u = r.domElement.toDataURL("image/png");
    return u.length > 2000 ? u : null;
  } finally {
    for (const t of trash) t.dispose();
    takeBack(r);
  }
}
