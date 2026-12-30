// A career basketball game with one takeover, played by the taught thumb, to look at it or film it. Made-up names. No backend. Never shipped.
//   vite --config scripts/gameday/arcade-play.config.ts, then /takeover-look.html?arcade=1&id=pure.sht&pos=SG
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { CareerHoopGame } from "@/components/career/nba/engine/game-screen";
import { toGame } from "@/lib/career/nba/engine/player";
import { mePlayer } from "@/lib/career/nba/engine/made-up";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { blankBuild } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { LIVE, mem, OWN, type OwnId } from "@/lib/rebuild/nba/play/takeovers/base";
import { glows } from "@/lib/rebuild/nba/play/takeovers/playmaking";
import { inSpot } from "@/lib/rebuild/nba/play/takeovers/shooting";
/* eslint-disable @typescript-eslint/no-explicit-any */
const W = window as any, q = new URLSearchParams(location.search);
const id = (q.get("id") ?? "pure.sht") as OwnId, pos = q.get("pos") ?? "SG", kind = OWN[id].kind;
if (!q.get("old")) LIVE.add(kind);
const teach = (await import(`./takeover-teach/${kind}.ts`)).teach;

/** What happened, step by step, since the takeover came on: so a script can pick the moment it wants. */
W.__seen = [] as any[];
let thumb: WholeThumb | null = null, rng = makeRng(1), of: HoopSim | null = null, at = 0, had: unknown = null;
const step0 = HoopSim.prototype.step;
HoopSim.prototype.step = function (this: HoopSim) {
  W.__sim = this;
  const s = this as any;
  if (s.career) {
    if (of !== this) (of = this), (rng = makeRng(Number(q.get("seed") ?? 5))), (thumb = new WholeThumb(this, s.career.team, rng, "sharp", "sharp")), (at = s.events.length);
    const me = s.me();
    // (Only the one that is looked at: the open builder gives him two, one after the other.)
    if (me?.pl.cx?.also) delete me.pl.cx.also;
    if (me && s.phase === "live") {
      // (It is filled for him, so that it is seen at once.)
      if (s.sigLeft <= 0 && me.side === (kind === "def" ? 1 : 0) && s.ball.state === "held" && s.n > 60) (s.sigHeat = 100), s.takeOver();
    }
    // (Before the thumb: what it presses happens at once.)
    const stun = s.ents.map((o: any) => o.stun);
    if (!(me && teach(this, id, rng))) thumb!.press();
    // (How many stand between him and the camera, which looks from midcourt.)
    const hides = (i: number) => { const p = s.ents[i]; return p ? s.ents.filter((o: any) => o !== p && o !== me && Math.abs(o.x - p.x) < 3.4 && o.y > p.y - 0.5 && o.y < p.y + 13).length : 9; };
    const was = me ? { hung: !!me.shot?.hung, d: Math.hypot(me.x - 25, me.y - 5.25), v: Math.hypot(me.vx, me.vy), spot: inSpot(this, me), free: s.ents.filter((o: any) => glows(this, me, o)).map((o: any) => o.i) } : null;
    step0.call(this);
    const mom = mem(this).mom;
    if (mom && mom !== had) (had = mom), (W.__moments = (W.__moments ?? 0) + 1), mom.hit && (W.__hits = (W.__hits ?? 0) + 1);
    for (; at < s.events.length; at++) {
      const e = s.events[at];
      if (s.sigLeft > 0 && ["release", "make", "miss", "pass", "move", "down", "block", "steal", "lob", "foul", "badge"].includes(e.k)) W.__seen.push({ ...e, mine: e.e === me?.i, ...was, hid: hides(e.k === "pass" ? e.to : e.e) + (me ? hides(me.i) : 0) });
    }
    // Through Contact: a man has just bounced off him.
    if (me?.shot && was && s.sigLeft > 0) for (const o of s.ents) if (o.side !== me.side && o.stun >= 28 && stun[o.i] < 20 && Math.hypot(o.x - me.x, o.y - me.y) < 7) W.__seen.push({ k: "bump", hid: hides(o.i) + hides(me.i), e: o.i, mine: true, steps: me.shot.t, ...was });
    W.__steps = (W.__steps ?? 0) + 1;
    if (W.__seen.length && W.__seen.at(-1).at === undefined) for (let i = W.__seen.length - 1; i >= 0 && W.__seen[i].at === undefined; i--) W.__seen[i].at = W.__steps;
    return;
  }
  step0.call(this);
};

const table = TABLES[pos as "PG"] as any, five = ["PG", "SG", "SF", "PF", "C"], spot = five.indexOf(pos);
const slice = table.pies.skill.find((x: any) => x.k === kind);
const most = <T,>(all: readonly T[], worth: (x: T) => number) => all.reduce((a, b) => (worth(b) > worth(a) ? b : a));
const skill = most<number[]>(table.pies.sets.skill, (c) => c[table.pies.skill.indexOf(slice)]!);
const pie = { ...pieOf(table, skill, table.pies.sets.body[0]), open: true, main: id } as any;
const role = most(rolesOf(table), (r: any) => slice.attrs.reduce((a: number, k: string) => a + (r.weight[k] ?? 0), 0));
const build = spendFor(table, scratch(table, blankBuild(table).body, pie), role), base = mePlayer(spot, 1, 26) as any;
const player = { ...base, first: "Jay", last: "Cole", num: "7", look: { skin: "#8d5524", head: "a", face: { smile: 0.15, jaw: 0.2, brow: 0.2 }, hair: { style: "twistfade", color: "#17120f" }, beard: { style: "none", color: "#17120f" }, brow: { style: 3, color: "#17120f" }, eye: "#4a2a16", shape: {}, tattoos: {} }, body: build.body, ceil: { ...base.ceil, ...build.ceil }, now: { ...base.now, ...build.ceil }, open: true, sig: id, pie } as any;
const LAST = [["Reed", "Vance", "Okoro", "Lund", "Tate", "Marsh", "Pike", "Sorrel", "Dunn", "Hale"], ["Crane", "Bishop", "Ivers", "Nash", "Kerr", "Stroud", "Amos", "Fell", "Rudd", "Boone"]];
const squad = (tag: string, k0: number, lvl: number) => Array.from({ length: 10 }, (_, k) => { const [big, v] = [k % 5, lvl - (k >= 5 ? 6 : 0)]; return { id: `${tag}${k}`, n: `${"DTMRAJCLEB"[k]}. ${LAST[k0]![k]}`, j: String(k * 3 + 10), p: five[big], ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 10 + big * 5, pdf: v - big * 2, stl: v - 5, blk: v - 16 + big * 6, ath: v, iq: v }, td: { us: 50, t3: 40 - big * 6, rim: 45 + big * 6, fd: 40 } }; });
const us = squad("u", 0, 76) as any[];
us[spot] = toGame(player);
const side = (name: string, ab: string, c: string, c2: string, roster: any) => ({ name, ab, c, c2, ovr: 78, roster });
const ask: any = { sport: "nba", mode: "full", level: "pro", seed: Number(q.get("seed") ?? 5), player, us: side("Banner Bay", "BAY", "#0e7c86", "#f6efdf", us), them: side("Ironwood", "IRN", "#7a1c34", "#ffffff", squad("t", 1, 78)), home: true, role: { starter: true, share: 0.85 }, trust: 90, chem: 70 };
const Page = () => <CareerHoopGame ask={ask} onDone={() => void (W.__over = true)} onQuit={() => void (W.__over = true)} />;
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
