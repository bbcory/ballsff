// The closet as the app opens it: park/closet.html?tab=Hats&tap=Beanie,Red&wait=6 . Taps the tab, then buttons by their words, says what is kept, and how long it took.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { keepFit } from "@/components/park/clothes/mine";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import type { Me } from "@/components/park/menu/closet";
import type { CareerPlayer } from "@/lib/career/contract";
import old from "@/lib/career/old-saves.json";
import { writeCareer } from "@/lib/career/store";
import { parkPicks, parkSquadFor } from "@/lib/park/game/squad";
import { GOLD } from "@/lib/park/gold-gloves";
if (new URLSearchParams(location.search).has("gold")) GOLD.on = true; // (&gold=1: the gold gloves switched on, here only.)
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search); if (!q.has("keep")) localStorage.removeItem("bb-park-outfit"); localStorage.setItem("bb.park.one.best", q.get("best") ?? "0");
// &career=0 (long braids and full sleeves) or 1 (a very big man): written to this browser's career store as the app does, then listed and picked by the
// Park's own code. The players are the old saves the tests keep, with looks of their own.
const all = (old as unknown as { players: { player: CareerPlayer }[] }).players.map((x) => x.player).filter((x) => x.sport === "nba"), look0 = { skin: "#c78d63", head: "k", face: { jaw: 0.6, nose: 0.4 }, hair: { style: "longbraids", color: "#6b2f1a" }, beard: { style: "full", color: "#2a1710" }, shape: {}, tattoos: { armL: "s-warriors-0", armR: "s-nature-1", neck: "x-crown", legL: "s-animals-0" } };
if (q.has("hang")) { const get = window.fetch.bind(window); window.fetch = ((u: RequestInfo | URL, o?: RequestInit) => (/man0/.test(String(u)) ? new Promise(() => undefined) : get(u, o))) as typeof fetch; }
const two = [{ ...all.find((x) => x.pos === "SF")!, look: look0 }, { ...all.find((x) => x.pos === "C")!, first: "Very", last: "Big", num: "50", body: { ...all.find((x) => x.pos === "C")!.body, ht: 86, wt: 330 }, look: { ...look0, skin: "#46281b", head: "n", hair: { style: "bigafro", color: "#120e0c" }, frame: "wide", tattoos: { armL: "s-faith-4" } } }] as unknown as CareerPlayer[];
// (&fits=2: two outfits already put away.)
if (q.has("fits")) { const o = SQUAD_NOW["you"]!; keepFit(0, { name: "Friday night", outfit: { ...o, top: "jacket", topA: "#7a1f2b", topB: "#f1ead8", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "bucket", hatA: "#1b1e26", hatB: "#c22f2f" } }); keepFit(1, { name: "", outfit: { ...o, top: "vest", topA: "#e8702a", topB: "#1b1e26", low: "longs", hat: "phones", hatA: "#c22f2f", hatB: "#f4f4f2", shoes: "boots" } }); } else localStorage.removeItem("bb-park-fits");
// (&was=1: an older closet put beside it as closet-was.tsx, never committed.)
const { Closet, meOf } = (q.has("was") ? await Object.values(import.meta.glob("../../../src/components/park/menu/closet-was.tsx"))[0]!() : await import("@/components/park/menu/closet")) as typeof import("@/components/park/menu/closet");
let me: Me | undefined;
if (q.has("career")) {
  for (const [slot, p] of two.entries()) await writeCareer({ v: 1, sport: "nba", slot, seed: 1, created: 0, updated: 0, player: p, facts: [], story: {}, world: {} } as never, { slot, sport: "nba", name: `${p.first} ${p.last}`, num: p.num, pos: p.pos, ovr: 80, team: "", updated: 0 } as never);
  const picks = await parkPicks(), squad = await parkSquadFor(picks[Number(q.get("career"))]!.slot); me = meOf(squad[0]!);
  console.log(`listed: ${picks.map((p) => p.name).join(", ")}; picked ${me.id}, ${me.ht} in, ${me.wt} lb, number ${me.num}, look: ${Object.keys(me.look ?? {}).join(" ")}; teammates ${squad.slice(1).map((p) => p.id).join(" ")}`);
}
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><Closet {...(me ? { me } : {})} onClose={() => undefined} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), button = (t: string) => { const [name, n = "1"] = t.split("~"); return [...document.querySelectorAll("button")].filter((b) => b.textContent?.trim() === name || b.getAttribute("aria-label") === name)[Number(n) - 1]; };
// (A thumb only gets what it sees: says when a thing has to be scrolled to first. "Skull~2": the second one called that.)
const seen = (b: HTMLElement) => { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, at = document.elementFromPoint(x, y); return !!at && (b.contains(at) || at.contains(b)); };
const pictures = async () => { const t0 = performance.now(); for (let i = 0; i < 200; i++) { const s = [...document.querySelectorAll("button > span:first-child")].filter((x) => x.className.includes("aspect")); if (s.length && s.every((x) => x.querySelector("img"))) break; await wait(50); } return Math.round(performance.now() - t0); };
const word = () => (document.body.textContent?.includes("Getting your player") ? "getting ready" : document.body.textContent?.includes("isn't showing up") ? "stuck" : "there"), until = async (w: string, s: number) => { const t0 = performance.now(); while (word() !== w && performance.now() - t0 < s * 1000) await wait(50); return `${word()} after ${Math.round(performance.now() - t0)} ms`; };
await wait(100); console.log(`him: ${await until(q.has("hang") ? "stuck" : "there", 60)}`);
// (&lose=1: the graphics card lets go of the picture and never gives it back. &hang=1: the player's file never comes.)
if (q.has("lose")) { const c = document.querySelector("canvas")!; c.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext(); console.log(`lost: ${await until("getting ready", 8)}`); console.log(`again: ${await until("there", 60)}, a new picture: ${document.querySelector("canvas") !== c}`); }
if (q.has("hang")) { document.title = "done"; await wait(1e6); }
const first = await pictures(); if (q.has("edges")) (await import("./edges")).edges(q.get("tab") ?? "closet"); if (q.get("tab")) { button(q.get("tab")!)!.click(); await wait(300); }
let taps = 0, scrolls = 0; for (const t of (q.get("tap") ?? "").split(",").filter(Boolean)) { const b = button(t); if (!b) console.log("NO BUTTON", t); else if (!seen(b)) { scrolls++; const r = b.getBoundingClientRect(); console.log(`SCROLL first: ${t} (${Math.round(r.x)}, ${Math.round(r.y)})`); } taps++; b?.click(); await wait(500); }
console.log(`TAPS ${taps}, to be scrolled to ${scrolls}`); const then = await pictures(); await wait(900);
console.log(`first shelf ready after ${first} ms, this one after ${then} ms; kept: ${localStorage.getItem("bb-park-outfit") ?? "nothing yet"}`); document.title = "done";
