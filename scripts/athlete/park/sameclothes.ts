// The clothes drawn with the whole paint and with only what he wears, point by point: park/sameclothes.html (&uniform=1: men in uniform, by themselves and beside dressed ones; &was=1: against wear-was.ts, an older one)
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { street } from "@/components/rebuild/athlete/arcade";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { BASE, CAST } from "./cast";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
const now = await import("@/components/park/clothes/wear"), old = new URLSearchParams(location.search).has("was"), was = old ? await Object.values(import.meta.glob("../../../src/components/park/clothes/wear-was.ts"))[0]!() as typeof now : now;
await Promise.all([loadAthletes("nba"), ...([0, 1, 2] as const).flatMap((l) => [loadHero(l), now.loadStreet(l), was.loadStreet(l)])]);
const W = 360, H = 480, r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 200); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping;
const draw = (w: typeof now, all: boolean, who: string, level: 0 | 1 | 2, an: number, d: number) => {
  street.wear = undefined as never; void w.loadStreet(level);
  const c = CAST[who]!, ap = appearanceOf({ id: c.id, ht: c.ht, wt: c.wt, look: c.look } as never), ath = new Athlete(6.5, ap.build, "arcade", true), fit = { ...BASE, ...c.fit }, scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(4, 11, 8); scene.background = new THREE.Color("#c98d4c"); scene.add(new THREE.HemisphereLight(), key, ath.root);
  const bare = new URLSearchParams(location.search).has("uniform"), m = w.withPaint(bare ? (all ? [] : [fit]) : all ? "all" : [fit], () => makeHero(ath, { ap, build: ap.build, gear: bare ? {} : w.gearOfOutfit(fit), level, seed: 11, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "", num: "7", name: "", shoe: fit.shoe, accent: fit.shoeB, sole: fit.sole, sock: "#ffffff", side: 1 } } as never));
  cam.position.set(Math.sin(an) * d, 3.55 + d * 0.07, Math.cos(an) * d); cam.lookAt(0, 3.55, 0); r.render(scene, cam);
  const px = new Uint8Array(W * H * 4), gl = r.getContext(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const url = r.domElement.toDataURL(); (m as { dispose(): void }).dispose(); return { px, url };
};
const out = document.createElement("canvas"), rows: [string, 0 | 1 | 2, number, number][] = [["slimT", 0, 0.35, 12], ["youX", 1, 0.35, 16], ["youX", 1, 2.8, 22], ["bigR", 0, 0.5, 14], ["bigH", 1, 0.5, 16], ["slimJ", 1, 0.3, 16], ["youK", 0, 0.35, 14], ["youK", 1, 2.8, 22], ["bigV", 0, 0.3, 14], ["slimW", 1, 0.35, 16], ["youL", 0, 0.5, 14], ["bigP", 1, 0.4, 16], ["slim1", 0, 0.35, 13], ["you1", 2, 0.35, 30], ["you2", 0, 0.4, 14], ["you2", 1, 2.7, 16], ["big3", 0, 0.35, 14], ["slim4", 0, 0.6, 12], ["you", 0, 0.3, 14], ["you", 1, 2.9, 16], ["slim", 0, 0.3, 13], ["big", 0, 0.4, 14], ["tall", 1, 0.3, 16], ["n2", 1, 2.9, 18]];
const wide = 12; out.width = W * wide; out.height = H * 3 * Math.ceil(rows.length / wide); const g = out.getContext("2d")!, pic = (u: string) => new Promise<HTMLImageElement>((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
for (const [k, [who, level, an, d]] of rows.entries()) {
  const a = draw(was, !old, who, level, an, d), b = draw(now, false, who, level, an, d); let far = 0, most = 0, man = 0; const diff = g.createImageData(W, H);
  for (let i = 0; i < a.px.length; i += 4) { const e = Math.max(...[0, 1, 2].map((c) => Math.abs(a.px[i + c]! - b.px[i + c]!))); if (e > 24) far++; most = Math.max(most, e); if (a.px[i] !== a.px[0] || a.px[i + 1] !== a.px[1]) man++; const y = H - 1 - Math.floor(i / 4 / W), o = (y * W + (i / 4) % W) * 4; diff.data[o] = diff.data[o + 1] = diff.data[o + 2] = Math.min(255, e * 4); diff.data[o + 3] = 255; }
  console.log(`${who}, level ${level}: ${far} of ${man} points on him differ by more than 24 of 255, the most ${most}`);
  const x = (k % wide) * W, y0 = Math.floor(k / wide) * H * 3; g.drawImage(await pic(a.url), x, y0); g.drawImage(await pic(b.url), x, y0 + H); g.putImageData(diff, x, y0 + H * 2);
}
await fetch("/shot?name=park-menu/sameclothes", { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) }); document.title = "done";
