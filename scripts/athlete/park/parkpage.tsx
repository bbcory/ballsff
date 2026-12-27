// Park's own page, both sports, as the app opens it, with two career players on the phone: parkpage.html?sport=nba|nfl&s=new|on&want=play|who|catch|gym|friends
// Finds what somebody wants to tap, says how far it is to be scrolled for and how many taps it takes, and how much there is to read. Never starts a game.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import type { CareerSport } from "@/lib/career/contract";
import { newCareer } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { blankBuild, settle } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { cardOf, writeCareer } from "@/lib/career/store";
import { GOLD } from "@/lib/park/gold-gloves";
import { dayOf, today, TODAY } from "@/lib/park/today";
// (&man=12.8.15: today's man switched on, here only, with these as his last goes; &beaten=1: he has beaten him already.)
{ const g = new URLSearchParams(location.search).get("man"); localStorage.removeItem("bb.park.today"); if (g !== null) { TODAY.on = true; localStorage.setItem("bb.park.today", JSON.stringify({ goes: g.split(".").filter(Boolean).map(Number) })); const t = today()!; if (new URLSearchParams(location.search).has("beaten")) localStorage.setItem("bb.park.today", JSON.stringify({ goes: [], day: dayOf(), num: t.num, beaten: true })); console.log(`TODAY ${t.man.n} of ${t.man.team.name}, ${t.num}`); } }
if (new URLSearchParams(location.search).has("gold")) GOLD.on = true; // (&gold=1: the gold gloves switched on, here only.)
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), sport = (q.get("sport") ?? "nba") as CareerSport, on = q.get("s") === "on", want = q.get("want") ?? "play";
const kit = await loadKit(sport);
for (const [slot, [first, last, pos, num]] of ([["Jay", "Rivers", sport === "nba" ? "SG" : "WR", "7"], ["Marcus", "Bell", sport === "nba" ? "C" : "QB", "12"]] as const).entries()) {
  const t = kit.engine.tables[pos]!, pie = t.pies.sets.skill[0] ? pieOf(t, t.pies.sets.skill[0], t.pies.sets.body.at(-1)!) : undefined;
  const s = newCareer(kit, sport, slot, { first, last, num, town: "Akron", origin: kit.world.origins[0]!.id, build: settle(t, blankBuild(t, undefined, pie)), look: { skin: slot ? "#46281b" : "#8d5a3c", head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} } as never, gear: { home: {} } } as never, 2026, 7, 1);
  await writeCareer(s, cardOf(kit, s) as never);
}
for (const k of ["bb-park-record", "bb-park-last", "bb-park-football", "bb-park-you", "bb-park-you-football", "bb-park-game"]) localStorage.removeItem(k);
localStorage.removeItem("bb.park.one.best"); if (q.has("best")) localStorage.setItem("bb.park.one.best", q.get("best")!);
if (on) { localStorage.setItem("bb-park-record", JSON.stringify({ sunday: [2, 0], rattlers: [1, 1], deep: [0, 1] })); localStorage.setItem("bb-park-last", JSON.stringify("rattlers")); (await import("@/lib/park/football/lot/kept")).countLot(localStorage, "night", true); (await import("@/lib/park/football/lot/kept")).countLot(localStorage, "moving", true); }
// (&row=2.4: basketball's ONE ON ONE, two wins in a row, his best before it four; &cut=5.3: and a game the phone cut off, or cut=0.0 before the first basket.)
localStorage.removeItem("bb-park-one"); localStorage.removeItem("bb-park-one-known"); if (q.has("knows")) { const { oneMan } = await import("@/lib/park/game/one"), n = Number(q.get("knows")); localStorage.setItem("bb-park-one-known", JSON.stringify({ men: [oneMan(n).player.id], last: n })); } // (&knows=3: he has lost to the third man.)
 if (q.has("row")) { const [now, best] = q.get("row")!.split(".").map(Number), cut = q.get("cut")?.split(".").map(Number); localStorage.setItem("bb-park-one", JSON.stringify({ row: { won: Array.from({ length: now! }, () => [7, 4]), best }, game: cut ? { number: now! + 1, seed: 5, you: null, save: cut[0]! + cut[1]! ? { v: 1, n: 6, score: cut, off: 0, on: [true] } : null } : null })); }
// (&bill=19.21: the last score against the next team, his first.)
localStorage.removeItem("bb-park-scores"); if (q.has("bill")) (await import("@/lib/park/last-score")).keepLastScore(localStorage, sport === "nba" ? "hoops" : "football", sport === "nba" ? "deep" : "cold", q.get("bill")!.split(".").map(Number) as never);
// (&next=7: the first six beaten, so the seventh is next, with a bill: each team's text in its place.)
if (q.has("next")) { const n = Number(q.get("next")), nba = sport === "nba", ids = nba ? (await import("@/lib/park/game/teams")).PARK_TEAMS.map((t) => t.id) : (await import("@/lib/park/football/teams")).FOOTBALL_TEAMS.map((t) => t.id); for (const k of ["bb-park-record", "bb-park-last", "bb-park-football"]) localStorage.removeItem(k); const K = await import("@/lib/park/kept"), F = await import("@/lib/park/football/lot/kept"); for (const id of ids.slice(0, n - 1)) nba ? (K.countGame(localStorage, id, true), K.keepLast(localStorage, id)) : F.countLot(localStorage, id, true); (await import("@/lib/park/last-score")).keepLastScore(localStorage, nba ? "hoops" : "football", ids[n - 1]!, nba ? [19, 21] : [22, 26]); }
const Page = sport === "nba" ? (await import("@/components/park/play")).ParkPlay : (await import("@/components/park/football/page")).FootballPark;
const root = createRootRoute({ component: () => <Page onClose={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)); await wait(4500);
// (&fit=1: does it all fit, and can it be hit? Every button under 44 px either way, everything that sticks out or is cut off, and what is seen without scrolling.)
if (q.has("fit")) {
  const W = innerWidth, all = [...document.querySelectorAll<HTMLElement>("button, a, input, [role=button]")].filter((b) => b.getBoundingClientRect().width > 0), name = (b: Element) => ((b.getAttribute("aria-label") ?? "") || (b.textContent ?? "")).trim().slice(0, 44);
  // (What really takes the touch: an invisible edge round a button counts.)
  const hit = (b: Element) => { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, at = (a: number, c: number) => b.contains(document.elementFromPoint(a, c)); if (y < 0 || y > innerHeight) return [r.width, r.height]; let w = 0, h = 0; for (let d = -200; d <= 200; d++) (at(x + d, y) && w++, at(x, y + d) && h++); return [Math.max(r.width, w), Math.max(r.height, h)]; };
  for (const b of all) { const r = b.getBoundingClientRect(), [w, h] = hit(b); if (w! < 43.5 || h! < 43.5) console.log(`SMALL ${w!.toFixed(0)}x${h!.toFixed(0)}: ${name(b)}`); if (r.right > W + 1 || r.left < -1) console.log(`OUT ${r.left.toFixed(0)} to ${r.right.toFixed(0)} of ${W}: ${name(b)}`); }
  for (const e of document.querySelectorAll<HTMLElement>("#root *")) { const c = getComputedStyle(e), r = e.getBoundingClientRect(); if (!r.width || !e.textContent?.trim() || c.visibility === "hidden") continue; if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && c.display !== "inline" && c.overflowX !== "visible") console.log(`CUT ${e.clientWidth} of ${e.scrollWidth}: ${e.textContent.trim().slice(0, 50)}`); if (e.children.length === 0 && (r.right > W + 1 || r.left < -1)) console.log(`TEXT OUT: ${e.textContent.trim().slice(0, 50)}`); }
  const play = document.querySelector(".rx-cta")!.getBoundingClientRect(); console.log(`PLAY ends ${(innerHeight - play.bottom).toFixed(0)} px over the edge`);
  console.log(`FIT ${sport} ${on ? "played" : "new"} ${W}x${innerHeight}: ${all.length} buttons; whole without scrolling: ${all.filter((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }).map(name).join(" | ")}`);
}
const say = (b: Element) => (b.getAttribute("aria-label") ?? "") + " " + (b.textContent ?? ""), find = (...t: RegExp[]) => t.map((x) => [...document.querySelectorAll("button")].find((b) => x.test(say(b).trim()))).find(Boolean);
const box = [...document.querySelectorAll<HTMLElement>("*")].filter((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((a, b) => b.clientHeight - a.clientHeight)[0], H = innerHeight;
let taps = 0, scrolled = 0;
const tap = async (b: HTMLElement | undefined, real = true) => { if (!b) return console.log("NOT THERE"); const r = b.getBoundingClientRect(), off = Math.max(0, r.bottom - H + 6, -r.top); if (off) { scrolled += Math.round(off); b.scrollIntoView({ block: "center" }); await wait(200); } taps++; console.log(`tap ${taps}: "${say(b).trim().slice(0, 40)}" ${Math.round(r.width)}x${Math.round(r.height)}${off ? `, ${Math.round(off)} px below the edge` : ""}`); if (real) b.click(); await wait(600); };
const words = (document.querySelector("[role=dialog]")?.textContent ?? "").trim().split(/\s+/).length;
if (want === "play") await tap(find(/^Play( them again| there again)?$/), false);
if (want === "who") { await tap(find(/^Change player/, /Rivers/)); await tap([...document.querySelectorAll<HTMLElement>("[role=radio]")].find((b) => /Bell/.test(b.textContent ?? "")), !q.has("open")); }
if (want === "catch") await tap(find(/^Catch practice/, /^One on one/i), false);
if (want === "gym") await tap(find(/^(Play f|F)ive on five/), false);
if (want === "friends") await tap(find(/With friends|^Friends/), false);
if (want === "last") await tap(find(/8\. /, /The Regulars/, /The Keyholders/), false);
console.log(`WANT ${want} (${sport}, ${on ? "has played" : "new"}, ${innerWidth}x${H}): ${taps} taps, ${scrolled} px to scroll; the page is ${((box?.scrollHeight ?? H) / H).toFixed(1)} screens long, ${words} words`);
// (&go=18: the game is opened after all, and the picture is of it, so many seconds in. &tapin=^Defense: that button is tapped in it.)
// (&cage=lost|again|done: basketball's ONE ON ONE opened from its card and played by nobody until the end of the game is there; again: and RUN IT BACK tapped.)
if (q.has("cage")) {
  const kept = () => localStorage.getItem("bb-park-one"), ends = () => [...document.querySelectorAll("button")].filter((b) => /^(Run it back|Again|Next man)/.test(b.getAttribute("aria-label") ?? ""))[0], t0 = performance.now();
  find(/^One on one/i)?.click(); while (!ends() && performance.now() - t0 < 85000) await wait(100); await wait(1100); console.log(`CAGE after ${((performance.now() - t0) / 1000).toFixed(0)} s: "${ends()?.getAttribute("aria-label")}", ${[...document.querySelectorAll("button")].map((b) => b.textContent?.trim()).filter((x) => x === "Done" || x === "Later").join(", ")}; kept ${kept()}; knows ${localStorage.getItem("bb-park-one-known")}`);
  if (q.get("cage") !== "lost") { const x = q.get("cage") === "done" ? [...document.querySelectorAll("button")].find((b) => /^(Done|Later)$/.test(b.textContent?.trim() ?? "")) : ends(); x?.click(); await wait(5000); console.log(`CAGE then: kept ${kept()}; ${document.body.innerText.replace(/\s+/g, " ").slice(0, 200)}`); }
  document.title = "done"; await wait(1e6);
}
if (q.has("go")) { find(/^Play( them again| there again)?$/)?.click(); await wait(Number(q.get("go")) * 1000); if (q.has("tapin")) { find(new RegExp(q.get("tapin")!))?.click(); await wait(400); } console.log("IN THE GAME:", [...document.querySelectorAll("button")].map((b) => say(b).trim().slice(0, 60)).join(" | ")); document.title = "done"; await wait(1e6); }
if (!q.has("stay")) box?.scrollTo(0, 0); await wait(300); document.title = "done";
