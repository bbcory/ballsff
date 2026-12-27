/**
 * The 24 men of the Cage's one on one, side by side, as the phone shows them (844 by 390, the game's own camera, dressed as in the game), all in
 * the same moment: is there anybody you couldn't tell from another? cage-men.html?men=1,2,3 [&names=0: letters, to guess who] [&near=1: cut out round him] [&cols=4] [&his: he has the ball] [&top=c22f2f: your color]
 * Taken by cage-men-shot.ts.
 */
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { oneOutfits } from "@/components/park/clothes/one-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { roundUp } from "@/components/park/clothes/wardrobes";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneMan, oneSetup } from "@/lib/park/game/one";
import { testSquad } from "@/lib/park/game/teams";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const [W, H] = [844, 390];
const men = (q.get("men") ?? "1,2,3,4,5,6,7,8").split(",").map(Number);
const near = q.has("near");
const names = q.get("names") !== "0";
const cols = num("cols", 4);
// (Before the courts are fetched: which one is, is asked then.)
setParkCourt("cage", false, { name: "Pops", ab: "SUN", c: "#c9772b", c2: "#f4e3c1" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), loadStreet(1), loadStreet(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const me = { ...testSquad()[0]!, id: "me" };
// (Cut out: twice the phone's points, so that it is what the eye sees held close.)
const [cw, ch] = near ? [340, 360] : [W, H];
const out = Object.assign(document.createElement("canvas"), { width: cw * cols, height: ch * Math.ceil(men.length / cols) });
const x = out.getContext("2d")!;
for (const [i, n] of men.entries()) {
  const m = oneMan(n);
  const t = m.team;
  setParkCourt("cage", false, { name: m.player.n, ab: t.ab, c: t.c, c2: t.c2 });
  const worn = dressGame(oneOutfits(m, { ...SQUAD_NOW["you"]!, ...(q.has("top") ? { topA: `#${q.get("top")}` } : {}) }, "me"), roundUp);
  worn.on();
  const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: m.player.n }] as Any;
  const cv = document.createElement("canvas");
  const court = new Court3D(cv, kits[0], kits[1]) as Any;
  court.resize(W, H, 2);
  // (He guards: you have the ball, he faces the camera's side as he does most of the time.)
  const game = new ParkGame({ ...oneSetup(me, n, num("seed", 4)), ...(q.has("same") ? { habit: "waits" as const } : {}) });
  const sim = game.sim as Any;
  let seen = 0;
  let t0 = 0;
  for (let k = 0; k < 6000; k++) {
    const his = sim.ents.find((e: Any) => e.team === 1);
    const my = sim.ents.find((e: Any) => e.team === 0);
    const h = sim.handler();
    const live = sim.phase === "live" && !game.checking && h?.i === (q.has("his") ? his.i : my.i) && !h.shot && h.act === "idle";
    game.stick(0, 0, 0);
    game.step();
    const fresh = sim.events.slice(seen);
    seen = sim.events.length;
    court.events(sim, fresh);
    t0 = live ? t0 + 1 / 60 : 0;
    const take = t0 >= num("at", 1);
    court.frame(sim, kits, 1 / 60, my.i, take || k < 3 || k % 40 === 0);
    if (!take) {
      if (k === 5999) console.error(`${n} never stood there`);
      continue;
    }
    const X = (i % cols) * cw;
    const Y = Math.floor(i / cols) * ch;
    if (near) {
      const [px, py] = court.project(his.x, his.y, his.pl.ht / 24) as [number, number];
      // (The picture is drawn as sharp as the court lets it be, whatever was asked for.)
      const s = cv.width / W;
      const [w, h] = [cw / 2, ch / 2];
      const [l, u] = [Math.max(0, Math.min(W - w, px - w / 2)), Math.max(0, Math.min(H - h, py - h / 2))];
      x.imageSmoothingQuality = "high";
      x.drawImage(cv, l * s, u * s, w * s, h * s, X, Y, cw, ch);
    } else x.drawImage(cv, X, Y, W, H);
    x.font = "bold 22px sans-serif";
    x.strokeStyle = "#000";
    x.lineWidth = 5;
    x.fillStyle = "#fff";
    const text = names ? `${n} ${m.player.n}` : "ABCDEFGHIJKLMNOPQRSTUVWX"[i]!;
    x.strokeText(text, X + 10, Y + ch - 12);
    x.fillText(text, X + 10, Y + ch - 12);
    x.lineWidth = 2;
    x.strokeRect(X, Y, cw, ch);
    break;
  }
  court.dispose?.();
  worn.off();
}
(window as Any).SHEETS = out.toDataURL("image/jpeg", 0.9);
