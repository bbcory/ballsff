// The clothes drawn with the old paint and the new one, point by point: park/sameclothes.html
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { street } from "@/components/rebuild/athlete/arcade";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { BASE, CAST } from "./cast";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
const now = await import("@/components/park/clothes/wear"), was = await import("@/components/park/clothes/wear-was" as string) as typeof now;
await Promise.all([loadAthletes("nba"), ...([0, 1, 2] as const).flatMap((l) => [loadHero(l), now.loadStreet(l), was.loadStreet(l)])]);
const W = 360, H = 480, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 200); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
const draw = (w: typeof now, who: string, level: 0 | 1 | 2, an: number, d: number) => {
  street.wear = undefined as never; void w.loadStreet(level);
  const c = CAST[who]!, ap = appearanceOf({ id: c.id, ht: c.ht, wt: c.wt, look: c.look } as never), ath = new Athlete(6.5, ap.build, "arcade", true), fit = { ...BASE, ...c.fit }, scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(4, 11, 8); scene.background = new THREE.Color("#c98d4c"); scene.add(new THREE.HemisphereLight(), key, ath.root);
  const m = makeHero(ath, { ap, build: ap.build, gear: w.gearOfOutfit(fit), level, seed: 11, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "", num: "7", name: "", shoe: fit.shoe, accent: fit.shoeB, sole: fit.sole, sock: "#ffffff", side: 1 } } as never);
  cam.position.set(Math.sin(an) * d, 3.55 + d * 0.07, Math.cos(an) * d); cam.lookAt(0, 3.55, 0); r.render(scene, cam);
  const px = new Uint8Array(W * H * 4), gl = r.getContext(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const url = r.domElement.toDataURL(); (m as { dispose(): void }).dispose(); return { px, url };
};
const out = document.createElement("canvas"), rows: [string, 0 | 1 | 2, number, number][] = [["slimT", 0, 0.35, 12], ["slimT", 1, 0.35, 22], ["slimT", 1, 2.6, 34], ["youX", 1, 2.8, 22], ["bigJ", 0, 0.3, 16], ["youK", 1, 0.35, 22], ["bigV", 1, 2.8, 22], ["slimW", 2, 0.35, 40], ["youK", 2, 2.8, 40], ["youL", 1, 0.4, 22], ["bigP", 1, 0.4, 22]];
out.width = W * rows.length; out.height = H * 3; const g = out.getContext("2d")!, pic = (u: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
for (const [k, [who, level, an, d]] of rows.entries()) {
  const a = draw(was, who, level, an, d), b = draw(now, who, level, an, d); let far = 0, most = 0, man = 0; const diff = g.createImageData(W, H);
  for (let i = 0; i < a.px.length; i += 4) { const e = Math.max(...[0, 1, 2].map((c) => Math.abs(a.px[i + c]! - b.px[i + c]!))); if (e > 24) far++; most = Math.max(most, e); if (a.px[i] !== a.px[0] || a.px[i + 1] !== a.px[1]) man++; const y = H - 1 - Math.floor(i / 4 / W), o = (y * W + (i / 4) % W) * 4; diff.data[o] = diff.data[o + 1] = diff.data[o + 2] = Math.min(255, e * 4); diff.data[o + 3] = 255; }
  console.log(`${who}, level ${level}: ${far} of ${man} points on him differ by more than 24 of 255, the most ${most}`);
  g.drawImage(await pic(a.url), k * W, 0); g.drawImage(await pic(b.url), k * W, H); g.putImageData(diff, k * W, H * 2);
}
await fetch("/shot?name=park-menu/sameclothes", { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) }); document.title = "done";
