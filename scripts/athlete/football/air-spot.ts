// The practice spot itself (rebuild/play/air-practice.ts) through its own camera, played by the computer's thumb: air-spot.html?arcade=1&save=air/spot
// A case: two rows of five, the whole screen of a phone, from just before he presses. window.lot: what the rules said, and which moves came.
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { airShot } from "@/components/rebuild/gameday/air-shot";
import { makeRng } from "@/lib/games/rng";
import { type AirMode, AirPractice, type Throw } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, z = 0.44, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const CASES: [AirMode, Throw, number][] = [["alone", "deep", 1], ["alone", "fade", 2], ["alone", "low", 3], ["covered", "fade", 4], ["covered", "short", 5], ["corner", "deep", 6]];
const use = CASES.filter((_, i) => !q.get("only") || q.get("only")!.split(",").includes(String(i)));
const sheet = Object.assign(document.createElement("canvas"), { width: 5 * W * z, height: use.length * 2 * H * z }), x2 = sheet.getContext("2d")!, said: Any[] = []; let clock = 0;
for (const [row, [mode, kind, seed]] of use.entries()) {
  const run = (film: number) => {
    const s = new AirPractice({ off: L(0), def: L(3), play: PASS_PLAYS[0]!, los: 25, rng: makeRng(seed) } as Any, mode, kind, seed % 2 ? 1 : -1, 0.8) as Any, words: string[] = [], shown = new Set<string>(); let up = -1, n = 0;
    s.snap();
    for (let i = 0; i < 400 && !(s.end && s.t > s.endAt + 1.6); i++) {
      if (mode === "corner") s.covers(s.cb); else s.runs(s.wr);
      s.step(g); const ev = s.events.splice(0) as string[]; clock += g; words.push(...ev.filter((e) => e.startsWith("air:")).map((e) => e.slice(4).replace(s.me.id, "me").replace(s.cb?.id ?? "-", "him"))); if (up < 0 && ev.some((e) => e.startsWith(`air:up:${s.me.id}`))) up = s.t;
      const now = film >= 0 && n < 10 && s.t >= film - 0.15 + n * 0.12 - 1e-6; eye.render = now ? draw : () => undefined;
      st.events(s, ev); st.aim(airShot(s), g, i === 0); st.frame(s, kit, { clock, shake: 0, toGo: 0, side: mode === "corner" ? "d" : "o", me: s.me.id, plain: true }, g);
      const d = st.rigs.get(s.me.id)?.doing; if (d) shown.add(d); const o = s.cb && st.rigs.get((s.me === s.cb ? s.wr : s.cb).id)?.doing; if (o) shown.add("him " + o);
      if (now) { const X = (n % 5) * W * z, Y = (row * 2 + Math.floor(n / 5)) * H * z; x2.drawImage(st.renderer.domElement, X, Y, W * z, H * z); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(`${mode} ${kind} ${(s.t - film).toFixed(2)} ${d || "-"}`, X + 4, Y + 13); n++; }
    }
    return { up: up < 0 ? s.endAt - 0.3 : up, words, shown: [...shown], end: s.end?.kind };
  };
  const once = run(-1), then = run(once.up); said.push({ mode, kind, ...then });
}
await fetch(`/shot?name=${q.get("save") ?? "air/spot"}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!))) });
(window as Any).lot = said; document.title = "done"; void N;
