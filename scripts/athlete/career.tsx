// Every career and basketball screen that shows him or a court, the real ones, one at a time: career.html?arcade=1&go=home
// go = home, player, front, story (&place=locker), draft (&hit=1), contract, sign, bye, drills (the page before a drill),
// drill (&id=spot), moments, game, shoot, cpu. sport=nba|nfl, kit=0..4 his team's colors. shots.ts beside this takes the pictures.
import "@/styles.css";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CareerApp } from "@/components/career/career-app";
import { CareerTab } from "@/components/career/tab";
import { Arrival } from "@/components/career/arrival";
import { RideAndSeat } from "@/components/career/seat";
import { TaleView } from "@/components/career/tale/tale-view";
import { arriveWords } from "@/lib/career/arrive-words";
import { AfterGame } from "@/components/career/after";
import { ContractTalks } from "@/components/career/contract-talks";
import { DraftNight } from "@/components/career/draft-night";
import { TUNE } from "@/components/career/draft-hug/hug";
import { Farewell } from "@/components/career/farewell";
import { StoryView } from "@/components/career/story-view";
import { loadDrillScreen, loadGameScreen, type DrillScreenProps, type GameScreenProps } from "@/components/career/slots";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import type { CareerSave, CareerSport, GameAsk } from "@/lib/career/contract";
import { askFor, newCareer, type Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { blankBuild, settle } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { writeCareer, cardOf, deleteCareer } from "@/lib/career/store";

// (The hug's numbers, so a script can try others on the screen.)
(window as unknown as { __hug: unknown }).__hug = TUNE;
const q = new URLSearchParams(location.search);
const go = q.get("go") ?? "home";
const sport = (q.get("sport") ?? "nba") as CareerSport;
const TEAMS = [
  { name: "Morris", ab: "MOR", c: "#8a1538", c2: "#f4f4f2" },
  { name: "Harbor", ab: "HAR", c: "#1d4f91", c2: "#f2c230" },
  { name: "Kings Row", ab: "KST", c: "#0c0c0e", c2: "#f7b500" },
  { name: "Timber", ab: "OAK", c: "#0b6b3a", c2: "#f2d04a" },
  { name: "Frost", ab: "FRO", c: "#e9ebef", c2: "#5b2a86" },
];
const team = TEAMS[Number(q.get("kit") ?? 0)]!;
const colors = { c: team.c, c2: team.c2, word: team.ab };
localStorage.setItem("bb-career-toured", "1");
localStorage.setItem("bb-hoop-moves", "1");
localStorage.setItem("bb-career-sport", sport);

const LOOK = { skin: "#8d5a3c", head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} };
// (&dressed=1, football: things nobody can miss, to see that his gear is there.)
const DRESSED: Record<string, string> = sport === "nfl" && new URLSearchParams(location.search).has("dressed") ? { helmetFinish: "chrome", visor: "gold", mask: "robot", gloves: "qb", towel: "front", towelColor: "#ff2d9b" } : {};
function make(kit: Kit): CareerSave {
  // (&pos=C: another position than the usual guard, to see a big man's night.)
  const pos = q.get("pos") ?? (sport === "nba" ? "SG" : "WR");
  const t = kit.engine.tables[pos]!;
  const pie = t.pies.sets.skill[0] ? pieOf(t, t.pies.sets.skill[0], t.pies.sets.body.at(-1)!) : undefined;
  const build = settle(t, blankBuild(t, undefined, pie));
  return newCareer(kit, sport, 0, { first: q.get("first") ?? "Jay", last: q.get("last") ?? "Rivers", num: q.get("num") ?? "7", town: "Akron", origin: kit.world.origins[0]!.id, build, look: LOOK as never, gear: { home: DRESSED } }, 2026, 7, 1);
}
const say = (t: string, who = "coach") => ({ who, name: who === "narrator" ? "" : "Coach Hale", t });
const scene = (place: string) => ({
  id: "x" + place, kind: q.get("kind") ?? (place === "call" ? "call" : place === "show" ? "show" : place === "press" ? "press" : "scene"), when: "Monday", title: "Local kid turns heads at the first practice", from: "coach", name: "Coach Hale", place: place === "call" || place === "show" ? undefined : place, at: 0, when: "Week 6",
  beats: [say("You were the last one out of here again. I don't say this to everybody, so listen. Friday, the ball's in your hands.")],
  choices: q.get("plain") ? undefined : [{ id: "a", t: "I've been waiting for this" }, { id: "b", t: "I just want to win" }],
});

function Load<P extends object>({ get, props }: { get: () => Promise<React.ComponentType<P> | null>; props: P }) {
  const [C, set] = useState<{ C: React.ComponentType<P> } | null>(null);
  useEffect(() => void get().then((c) => c && set({ C: c })), [get]);
  return C ? <C.C {...props} /> : null;
}
const nothing = () => undefined;
function Screen({ kit, save }: { kit: Kit; save: CareerSave }): ReactNode {
  const me = save.player;
  const ask = useMemo<GameAsk | null>(() => {
    if (go !== "moments" && go !== "game" && go !== "after" && go !== "ride") return null;
    const todo = kit.world.now(save.world, me).todos.find((t) => t.kind === "game");
    return todo ? askFor(kit, save, todo.id, go === "game" ? "full" : "moments") : null;
  }, [kit, save, me]);
  if (go === "home" || go === "player" || go === "phone" || go === "season" || go === "legacy") return <CareerApp sport={sport} slot={0} view={go} go={nothing} onExit={nothing} />;
  if (go === "front") return <div className="rebuild gmd rx-hub"><main className="rx-main"><CareerTab /></main></div>;
  if (go === "story") return <StoryView scene={scene(q.get("place") ?? "locker") as never} save={save} me={me} colors={colors} onDone={nothing} onSkipAll={nothing} more={1} />;
  // (These open on top of the career: the look they inherit comes with a stand-in for it.)
  const under = q.get("arcade") ? <div hidden className="cr" data-arcade="1" /> : null;
  if (go === "draft") {
    const hit = q.get("hit");
    const names = ["Marcus Bell", "Theo Grant", "Dre Whitlock", "Omar Diallo", "Cal Reyes"];
    const picks = names.map((name, i) => ({ round: 1, pick: i + 1, team: `The ${TEAMS[i]!.name}`, ab: TEAMS[i]!.ab, c: TEAMS[i]!.c, name, pos: "SG", from: "State" }));
    const mine = { round: 1, pick: 1, team: `The ${team.name}`, ab: team.ab, c: team.c, name: "Jay Rivers", pos: "SG", from: "Akron", me: true, say: "He'll start on day one." };
    return <>{under}<DraftNight picks={(q.get("undrafted") ? picks : hit ? [mine] : [...picks, mine]) as never} me={q.get("ht") ? { ...me, body: { ...me.body, ht: Number(q.get("ht")) } } : me} save={{ ...save, player: q.get("ht") ? { ...me, body: { ...me.body, ht: Number(q.get("ht")) } } : me, story: { ...save.story, cast: { ...save.story.cast, parent: q.get("parent") ?? "Mom" } } }} onDone={nothing} /></>;
  }
  if (go === "contract" || go === "sign") {
    const todo = { id: "c", kind: "contract", title: "Free agency", options: TEAMS.slice(0, 4).map((t, i) => ({ id: "o" + i, label: `${i ? "" : "Re-sign with the "}${t.name}`, note: `${4 - i} years, $${22 + i * 3}M a year`, c: t.c })).concat([{ id: "w", label: "Wait a week", note: "See who else calls", c: "" }] as never) };
    if (go === "sign") setTimeout(() => document.querySelectorAll<HTMLButtonElement>(".cr-offer")[Number(q.get("kit") ?? 0)]?.click(), 400);
    return <>{under}<ContractTalks todo={todo as never} me={me} agent="Dana Cole" team={team} onPick={nothing} onBack={nothing} /></>;
  }
  if (go === "bye") return <Farewell kit={kit} save={save} vote={{ k: "hof", v: true, n: 91 } as never} colors={colors} onDone={nothing} />;
  if (go === "drills") {
    setTimeout(() => [...document.querySelectorAll("button")].find((b) => /^Start$/.test(b.textContent ?? ""))?.click(), 1500);
    return <CareerApp sport={sport} slot={0} view="home" go={nothing} onExit={nothing} />;
  }
  if (go === "drill") return <Load<DrillScreenProps> get={drillOf} props={{ id: q.get("id") ?? "spot", player: me, onDone: nothing, onQuit: nothing }} />;
  if (go === "ride" && ask) {
    const message = { from: "coach", t: ["You're in early tonight.", "Ready for them?"], answers: [{ id: "a", t: "Been ready all week" }, { id: "b", t: "We'll see" }] };
    return <>{under}<RideAndSeat ask={ask} message={message as never} onDone={nothing} /></>;
  }
  if (go === "arrival") return <>{under}<Arrival save={save} colors={colors} words={arriveWords(save.story.cast?.parent)} first="Friday's game" onDone={nothing} /></>;
  if (go === "faceoff") return <>{under}<TaleView scene={{ ...scene("tunnel"), title: "Face to face", tale: { kind: "faceoff", with: [] } } as never} save={save} colors={colors} more={0} onDone={nothing} onLater={nothing} /></>;
  if (go === "after" && ask) {
    const result = kit.world.sim(ask);
    if (q.get("met")) result.goals = (ask.goals ?? []).map(() => true);
    return <>{under}<AfterGame kit={kit} sport={sport} ask={ask} result={result} out={{ save, notes: [], gains: [] } as never} fansWas={0} attrName={{}} colors={colors} onDone={nothing} /></>;
  }
  if (ask) return <Load<GameScreenProps> get={gameOf} props={{ ask, onDone: nothing, onQuit: nothing }} />;
  if (go === "shoot") return <NbaPractice team={6} onClose={nothing} />;
  if (go === "cpu") return <NbaPractice open="game" team={6} foe={12} onClose={nothing} />;
  return null;
}
const drillOf = () => loadDrillScreen(sport);
const gameOf = () => loadGameScreen(sport);

const kit = (await loadKit(sport))!;
// (&old=file.json beside this page: a career saved by an older version, opened as it is.)
// (&c=ffffff&c2=000000: his team in other colors. &day=game|choice|contract|draft|advance|none: that kind of day. &quiet=1: nobody waiting.)
const now = kit.world.now.bind(kit.world);
const paint = (v: string | null, was: string) => (v ? `#${v}` : was);
kit.world.now = (w, p) => {
  const n = now(w, p), day = q.get("day");
  const todos = !day ? n.todos : day === "none" ? [] : day === "game" ? n.todos.filter((t) => t.kind === "game") : [{ id: "day", kind: day as never, title: { choice: "Who do you sit with?", contract: "Free agency", draft: "Draft night", advance: "Rest the ankle" }[day]!, note: "Out about two weeks. Everything waits for you.", ...(day === "choice" ? { options: [{ id: "a", label: "The guys from the block", note: "They have known you since you were small" }, { id: "b", label: "The captains", note: "Coach notices who you sit with" }, { id: "c", label: "Eat alone", note: "A quiet hour before practice" }] } : {}) }, ...n.todos.filter((t) => t.kind === "game")];
  return { ...n, todos, team: n.team && { ...n.team, c: paint(q.get("c"), n.team.c), c2: paint(q.get("c2"), n.team.c2) } };
};
const save = q.get("old") ? ((await (await fetch(q.get("old")!)).json()) as CareerSave) : make(kit);
// (&lose=1: the next game comes out the other way round.)
if (q.get("lose")) {
  const sim = kit.world.sim.bind(kit.world);
  kit.world.sim = (a) => {
    const r = sim(a);
    return { ...r, score: [Math.min(...r.score), Math.max(...r.score)], won: false };
  };
}
if (go === "front" && !q.get("cards")) await deleteCareer(sport, 0);
else await writeCareer({ ...(q.get("quiet") ? { ...save, story: { ...save.story, queue: [] } } : save), ...(q.get("short") ? { world: { ...(save.world as object), short: true } as never } : {}) }, cardOf(kit, save, 71));
const root = createRootRoute({ component: () => <Screen kit={kit} save={save} /> });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
Object.assign(window, { lab: { kit, save } });
document.title = "up";
