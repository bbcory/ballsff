// Friends league the way the server runs it (stored apart, loaded, one move, stored again): bun t10.ts <seasons>
import { readFileSync } from "node:fs";
const R = new URL("../../src/lib/rebuild/nba/", import.meta.url).pathname; const P = new URL("../../public/", import.meta.url).pathname;
await import(R + "wire.ts");
const L = await import(R + "league.ts"); const F = await import(R + "friends.ts"); const SE = await import(R + "seats.ts"); const SV = await import(R + "save.ts"); const O = await import(R + "office.ts"); const D = await import(R + "draft.ts"); const T = await import(R + "trade.ts");
const pack = JSON.parse(readFileSync(P + "rebuild-data/nba.v1.json", "utf8"));
const ix = (ab: string) => pack.teams.findIndex((t: any) => t.ab === ab);
let save = L.newSave(pack, { slot: 0, team: ix("BOS"), seed: 9, start: "opening" });
save.league = { id: "x", name: "Test", gms: [save.team] }; save.settings.fire = false;
for (const ab of ["LAL", "UTAH", "CHI"]) console.log(ab, JSON.stringify(F.addGm(save, ix(ab), "Pal")));
let db: any; let seats: any; let big = 0, slow = 0, n = 0;
const store = async () => { const x = SE.splitSeats(save); seats = JSON.parse(JSON.stringify(x.seats)); db = await F.packText(x.shared); big = Math.max(big, db.length); };
const load = async (t: number) => { save = await F.unpackText(db); const home = save.team; save.league.seats = Object.fromEntries(Object.entries(seats).filter(([k]) => Number(k) !== home)); SE.sit(save, home, seats[home]); SE.takeSeat(save, t); };
const host = save.team; await store();
const adv = async (k: string) => { const t0 = performance.now(); await load(host); const r = F.advance(save, k); await store(); slow = Math.max(slow, performance.now() - t0); n++; return r; };
const act = async (t: number, ops: any[]) => { await load(t); const r = F.applyOps(save, ops); SE.takeSeat(save, host); await store(); return r; };
// Things that must be refused.
await load(ix("LAL")); const bosMan = SV.rosterOf(save, host)[0].id; const lalMan = SV.rosterOf(save, save.team).sort((a: any, b: any) => b.ovr - a.ovr)[0].id;
console.log("waive another team's man:", JSON.stringify(await act(ix("LAL"), [["waive", bosMan]])), "| junk:", JSON.stringify(await act(ix("LAL"), [["constructor"], ["__proto__"]])), "| robbery:", JSON.stringify(await act(ix("LAL"), [["deal", { a: 0, b: ix("DEN"), give: [], get: [bosMan] }]])));
console.log("rotation:", JSON.stringify(await act(ix("LAL"), [["desk", { assist: { rotation: false, scout: true }, pace: 80, plan: { ids: [lalMan, bosMan], min: { [lalMan]: 41 } } }]]))); await load(ix("LAL")); console.log("  kept", save.fo[save.team].plan, save.assist.rotation, "| boston desk untouched:", (await load(host), save.assist.rotation), save.fo[host].plan);
for (let y = 0; y < Number(process.argv[2] ?? 1); y++) {
  let g = 0; while ((await load(host), save.phase !== "off") && g++ < 80) await adv("week");
  console.log(save.season, "season over · champ", save.teams[save.po.champ].ab, "gp", Math.min(...L.standings(save).map((r: any) => r.w + r.l)), "inboxes", Object.entries(seats).map(([t, s]: any) => `${save.teams[t].ab}:${s.inbox.length}/${s.job.trust}`).join(" "), "boxes", Object.keys(save.box).length);
  g = 0; let picks = 0; let bids = 0; let skips = 0;
  while ((await load(host), save.phase === "off") && g++ < 60) {
    const c = F.onClock(save);
    if (c !== null) { if (picks % 3 === 2) { await adv("skip"); skips++; } else { await load(c); const b = D.boardChoice(save); const r = await act(c, [["pick", b.id]]); if (!r.ok) console.log("pick?", r); } picks++; continue; }
    if (save.off.step === "fa" && (save.off.faDay ?? 0) === 1) for (const t of save.league.gms) { await load(t); const fa = SV.freeAgents(save).filter((p: any) => p.ovr >= 78).sort((a: any, b: any) => b.ovr - a.ovr).slice(0, 5); for (const p of fa) { const r = await act(t, [["bid", p.id, { first: 28000, years: 3, way: "room" }]]); if (r.ok) bids++; } }
    const s = save.off.step; const r = await adv("next"); if (!r.ok) { console.log("stuck", s, r); break; }
    if (s === "fa" && Object.values(seats).some((x: any) => x.off?.rep?.signed?.length)) { await load(host); if (save.off?.faDay === 4) console.log("  day 3:", Object.entries(seats).map(([t, x]: any) => `${save.teams[t].ab} missed ${x.off?.rep?.missed?.length ?? 0} standing ${x.off?.offers?.length ?? 0}`).join(" · ")); }
  }
  const ro = save.league.gms.map((t: number) => `${save.teams[t].ab} ${SV.rosterOf(save, t).filter((p: any) => p.r !== "tw").length} $${Math.round(O.payroll(save, t) / 1000)}M`).join(" · ");
  console.log("  offseason done · picks by people", picks, "skips", skips, "bids", bids, "→", save.season, save.phase, "|", ro, "| rosters", Math.min(...save.teams.map((_: any, t: number) => SV.rosterOf(save, t).filter((p: any) => p.r !== "tw").length)));
}
// A trade between two people.
await load(ix("LAL")); const mine = SV.rosterOf(save, save.team).filter((p: any) => p.c && !p.c.k); const theirs = SV.rosterOf(save, ix("CHI")).filter((p: any) => p.c && !p.c.k); let done = false;
outer: for (const a of mine) for (const b of theirs) { const d = { a: save.team, b: ix("CHI"), give: [a.id], get: [b.id] }; if (T.checkDeal(save, d).ok) { SE.takeSeat(save, ix("CHI")); const r = F.gmTrade(save, ix("LAL"), d); console.log("trade", a.n, "for", b.n, JSON.stringify(r), "now", SV.byId(save, a.id).t === ix("CHI"), SV.byId(save, b.id).t === ix("LAL"), "desk back", save.team === ix("CHI"), "again:", JSON.stringify(F.gmTrade(save, ix("LAL"), d))); done = true; break outer; } }
if (!done) console.log("no legal trade found");
console.log("news for you only:", save.news.filter((x: any) => x.me !== undefined).length, "of", save.news.length, "| biggest stored", Math.round(big / 1024), "KB | slowest step", Math.round(slow), "ms over", n);
