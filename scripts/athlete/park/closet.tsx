// The closet as the app opens it: park/closet.html?tab=Hats&tap=Beanie,Red&wait=6 . Taps the tab, then buttons by their words, says what is kept, and how long it took.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { keepFit } from "@/components/park/clothes/mine";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import type { Me } from "@/components/park/menu/closet";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { SWATCHES } from "@/components/park/menu/closet-colors";
import { PRINT_COLORS, PRINT_THINGS } from "@/components/park/menu/closet-prints";
import type { CareerPlayer } from "@/lib/career/contract";
import old from "@/lib/career/old-saves.json";
import { writeCareer } from "@/lib/career/store";
import { parkPicks, parkSquadFor } from "@/lib/park/game/squad";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search); if (!q.has("keep")) localStorage.removeItem("bb-park-outfit");
// &career=0 (long braids and full sleeves) or 1 (a very big man): written to this browser's career store as the app does, then listed and picked by the
// Park's own code. The players are the old saves the tests keep, with looks of their own.
const all = (old as unknown as { players: { player: CareerPlayer }[] }).players.map((x) => x.player).filter((x) => x.sport === "nba"), look0 = { skin: "#c78d63", head: "k", face: { jaw: 0.6, nose: 0.4 }, hair: { style: "longbraids", color: "#6b2f1a" }, beard: { style: "full", color: "#2a1710" }, shape: {}, tattoos: { armL: "s-warriors-0", armR: "s-nature-1", neck: "x-crown", legL: "s-animals-0" } };
const two = [{ ...all.find((x) => x.pos === "SF")!, look: look0 }, { ...all.find((x) => x.pos === "C")!, first: "Very", last: "Big", num: "50", body: { ...all.find((x) => x.pos === "C")!.body, ht: 86, wt: 330 }, look: { ...look0, skin: "#46281b", head: "n", hair: { style: "bigafro", color: "#120e0c" }, frame: "wide", tattoos: { armL: "s-faith-4" } } }] as unknown as CareerPlayer[];
// (&fits=2: two outfits already put away.)
if (q.has("fits")) { const o = SQUAD_NOW["you"]!; keepFit(0, { name: "Friday night", outfit: { ...o, top: "jacket", topA: "#7a1f2b", topB: "#f1ead8", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "bucket", hatA: "#1b1e26", hatB: "#c22f2f" } }); keepFit(1, { name: "", outfit: { ...o, top: "vest", topA: "#e8702a", topB: "#1b1e26", low: "longs", hat: "phones", hatA: "#c22f2f", hatB: "#f4f4f2", shoes: "boots" } }); } else localStorage.removeItem("bb-park-fits");
// (&lots: as many of everything as is planned, made up here from what there is: 35 prints, 10 patterns, 25 colors, 24 fits.)
const pats = ["plain", "block", "stripes", "slash", "patches"] as const, hexes = ["#e06a9c", "#2f8f5b", "#f0b429", "#1b1e26", "#e8702a", "#6d4bb8", "#7fc4e8"];
if (q.has("lots")) {
  const push = <T,>(a: readonly T[], ...b: T[]) => void (a as T[]).push(...b);
  push(SWATCHES, ...["#0f766e", "#a3e635", "#b45309", "#7a1f2b", "#d1d5db", "#4a5568", "#fb7185", "#c4b5fd", "#99f6e4", "#fde68a"].map((hex, i) => ({ hex, name: `More ${i + 1}` })));
  push(READY_FITS, ...Array.from({ length: 16 }, (_, i) => ({ name: `Fit no. ${i + 9}`, outfit: { ...READY_FITS[i % 8]!.outfit, topA: hexes[i % 7]!, lowA: hexes[(i + 3) % 7]! } })));
  push(PRINT_THINGS, { what: "Prints", row: 6, quiet: true, part: "chest", items: Array.from({ length: 35 }, (_, i) => ({ label: `Print ${i + 1}`, put: { topP: pats[i % 5]!, topB: hexes[i % 7]! } })) });
  push(PRINT_COLORS, { label: "Print", of: "topB" });
}
const { Closet, meOf } = await import("@/components/park/menu/closet"), { KINDS } = await import("@/components/park/menu/closet-items");
if (q.has("lots")) (KINDS.find((k) => k.id === "tops")!.things.find((t) => t.toggle)!.items as { label: string; put: object; when?: unknown }[]).push(...pats.map((topP, i) => ({ label: `Pattern ${i + 6}`, put: { topP, topB: hexes[i]! } })));
let me: Me | undefined;
if (q.has("career")) {
  for (const [slot, p] of two.entries()) await writeCareer({ v: 1, sport: "nba", slot, seed: 1, created: 0, updated: 0, player: p, facts: [], story: {}, world: {} } as never, { slot, sport: "nba", name: `${p.first} ${p.last}`, num: p.num, pos: p.pos, ovr: 80, team: "", updated: 0 } as never);
  const picks = await parkPicks(), squad = await parkSquadFor(picks[Number(q.get("career"))]!.slot); me = meOf(squad[0]!);
  console.log(`listed: ${picks.map((p) => p.name).join(", ")}; picked ${me.id}, ${me.ht} in, ${me.wt} lb, number ${me.num}, look: ${Object.keys(me.look ?? {}).join(" ")}; teammates ${squad.slice(1).map((p) => p.id).join(" ")}`);
}
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><Closet {...(me ? { me } : {})} onClose={() => undefined} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), button = (t: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === t || b.getAttribute("aria-label") === t);
const pictures = async () => { const t0 = performance.now(); for (let i = 0; i < 200; i++) { const s = [...document.querySelectorAll("button > span:first-child")].filter((x) => x.className.includes("aspect")); if (s.length && s.every((x) => x.querySelector("img"))) break; await wait(50); } return Math.round(performance.now() - t0); };
const first = await pictures(); if (q.get("tab")) { button(q.get("tab")!)!.click(); await wait(300); }
for (const t of (q.get("tap") ?? "").split(",").filter(Boolean)) { const b = button(t); if (!b) console.log("NO BUTTON", t); b?.click(); await wait(500); }
const then = await pictures(); await wait(900);
console.log(`first shelf ready after ${first} ms, this one after ${then} ms; kept: ${localStorage.getItem("bb-park-outfit") ?? "nothing yet"}`); document.title = "done";
