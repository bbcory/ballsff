// Park football on the Lot the way the game has it: five on five, street clothes, the Lot where the stadium stands
// (setParkField), through the real stage. The computer plays both sides, down after down, until each of the game's own
// moments has come up once: a touchdown, a big hit (a sack, a truck or a knockout) and a side on fire.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts
//   http://127.0.0.1:5333/lot-ten.html?team=night&lite=0&name=lot-ten      (tier=0..3 the detail step, far=1 a camera from further back)
//   los=54&back=20&high=5: a down at his own goal line with the camera behind the end line, where the crowd and the trucks
//   stand (they are left out while it is there: lot.ts `seen`).
// For each moment: a picture as it happens, half a second and a second and a half after (BB Players/source/park-shots/
// <name>-<moment>-<n>.png), and where the place was told it happened beside where the ball really was, in the Lot's own
// feet. Also what a picture with ten men costs: draws, triangles, ms. window.lab and the page's text have it all.
import * as THREE from "three";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { footballOutfits } from "@/components/park/clothes/football-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { setParkNight } from "@/lib/park/hour";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf, ParkDown } from "@/lib/park/football/down";
import { crew } from "@/lib/park/football/people";
import { PARK_PLAYS } from "@/lib/park/football/plays";
import { LOT } from "@/lib/park/football/rules";
import { footballTeam } from "@/lib/park/football/teams";
import { botStep, cpuCarry } from "@/lib/rebuild/play/sim";
if (localStorage.getItem("bb-arcade") !== "1") {
  localStorage.setItem("bb-arcade", "1");
  location.reload();
}
/* eslint-disable @typescript-eslint/no-explicit-any */
const q = new URLSearchParams(location.search);
const N = (k: string, d: number) => Number(q.get(k) ?? d);
const name = q.get("name") ?? "lot-ten";
(globalThis as any).__LOOK = N("tier", 0);
if (q.has("day")) setParkNight(q.get("day") !== "1");
setParkField("lot", q.get("lite") === "1");
const team = footballTeam(q.get("team") ?? "night");
await Promise.all([
  loadAthletes("nfl"),
  loadHero(1, true),
  loadHero(2, true),
  loadStreet(1),
  loadStreet(2),
]);
await stageReady();
const [you, them] = [crew("You", 5), footballCrew(team, 5)];
const worn = dressGame(
  footballOutfits(
    team.id,
    you,
    { ...SQUAD_NOW["you"]!, top: "jacket", hat: "bucket", socks: "high" },
    "You0",
  ),
);
worn.on();
const [W, H] = [N("w", 844), N("h", 390)];
const cv = document.getElementById("g") as HTMLCanvasElement;
cv.style.width = `${W}px`;
cv.style.height = `${H}px`;
const st = new Stage(cv) as any;
st.resize(W, H, N("d", 2));
const kit = { oc: "#1d4ed8", oc2: "#f8fafc", dc: team.c, ez: "#1d3f8f", ezName: "LOT" } as any;
let clock = 0;
/** What the place is told, beside where the ball is on it (its own feet: across from the middle, down from its near goal line). */
const told: { ev: string; at: [number, number] | undefined; ball: [number, number] }[] = [];
let sim: any = null;
const hook = () => {
  const place = st.arena?.place;
  if (!place || place.__hooked) return;
  place.__hooked = true;
  const was = place.event?.bind(place);
  place.event = (ev: string, at?: [number, number]) => {
    const [b, p] = [
      st.ball.getWorldPosition(new THREE.Vector3()),
      st.arena.park.getWorldPosition(new THREE.Vector3()),
    ];
    if (/^(td|sack|truck|ko:|fire:)/.test(ev))
      told.push({ ev, at, ball: [Math.round((b.x - p.x) * 3), Math.round((b.z - p.z) * 3)] });
    was?.(ev, at);
  };
};
const draw = (ev: string[]) => {
  clock += 1 / 60;
  hook();
  st.events(sim, ev);
  const f = sim.phase === "run" ? (sim.byId.get(sim.ball.held) ?? sim.qb) : sim.qb;
  const far = q.get("far") === "1";
  st.aim(
    {
      fx: 20,
      fy: f.y + (far ? 6 : 3),
      back: N("back", far ? 22 : 13),
      height: N("high", far ? 9 : 6),
      ahead: 2,
      flip: false,
      lift: 0,
      speed: 20,
      orbit: N("orbit", 0),
    },
    1 / 60,
    clock < 0.05,
  );
  st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" }, 1 / 60);
};
const shot = async (n: string) =>
  void (await fetch(`/shot?name=${name}-${n}`, {
    method: "POST",
    body: await new Promise<Blob>((ok) => cv.toBlob((x) => ok(x!))),
  }));
const seen: Record<string, number> = {};
const want = ["td", "hit", "fire"];
const kindOf = (ev: string) =>
  ev === "td"
    ? "td"
    : ev === "sack" || ev === "truck" || ev.startsWith("ko:")
      ? "hit"
      : ev.startsWith("fire:")
        ? "fire"
        : "";
let cost: any = null;
let ms = 0;
const downs: string[] = [];
for (let s = 1; s <= N("downs", 60) && want.some((w) => !seen[w]); s++) {
  const play = PARK_PLAYS[s % PARK_PLAYS.length]!;
  // (Near the goal, so that a score is likely; every third down the offense starts hot and catches fire at the snap.)
  const hot = s % 3 === 0;
  const down = new ParkDown({
    off: lineupOf(you),
    def: lineupOf(them),
    play,
    look: s % 2 ? "man" : "blitz",
    men: 5,
    count: 2,
    los: N("los", LOT.goal - 12),
    rng: makeRng(s),
    heat: { o: hot ? 1 : 0, d: 0 },
  } as never);
  sim = down.sim;
  for (let i = 0; i < 30; i++) draw([]);
  if (!cost) {
    // What a picture with ten men at the line costs.
    cost = { ...st.look.cost, men: sim.ents.length };
    const gl = st.renderer.getContext();
    const t0 = performance.now();
    for (let i = 0; i < 60; i++) {
      draw([]);
      gl.finish();
    }
    ms = (performance.now() - t0) / 60;
    await shot("line");
  }
  sim.snap();
  if (hot) sim.igniteO();
  let after: { k: string; n: number } | null = null;
  for (let i = 0; i < 600; i++) {
    if (!sim.result) {
      if (sim.phase === "run") cpuCarry(sim);
      else botStep(sim);
    }
    down.step();
    const ev: string[] = sim.events.splice(0);
    draw(ev);
    for (const e of ev) {
      const k = kindOf(e);
      if (k && !seen[k] && !after) {
        seen[k] = s;
        after = { k, n: 0 };
      }
    }
    if (after) {
      if (after.n === 0 || after.n === 30 || after.n === 90) await shot(`${after.k}-${after.n}`);
      if (after.n++ > 90) after = null;
    }
    if (sim.result && !after && i > 120) break;
  }
  downs.push(`${s} ${play.id}: ${sim.result?.kind ?? "?"}${sim.result?.td ? " td" : ""}`);
}
worn.off();
const lab = {
  cost,
  ms: Math.round(ms * 100) / 100,
  seen,
  told,
  downs,
  tier: (globalThis as any).__LOOK,
  programs: st.renderer.info.programs?.length,
};
Object.assign(window, { lab });
document.getElementById("o")!.textContent = JSON.stringify(lab, null, 1);
document.title = "done";
