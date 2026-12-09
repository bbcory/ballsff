// Past NFL draft classes, read outside the app's servers by the GitHub job (task: past).
// For every pick: who he was before the draft (size, pre-draft rank and grade, his college
// seasons from the public college feed) and what he became (nflverse draft_picks, joined by
// year + pick number, never by name). Writes src/lib/prospect-data/past-classes.ts.
import { writeFileSync } from "node:fs";

// Every class the public feeds reach (2004 on; a run from 2000 found nothing before that) (Cory, Dec 8, 2026: comparisons should draw on every
// class, not the last few). Classes before RICH keep only players with something to compare
// (a college stat line or a pre-draft rank), which keeps the saved file small.
const FIRST = 2004, RICH = 2019, LAST = new Date().getUTCFullYear();
const AGENTS = ["curl/8.5.0", "Mozilla/5.0 (compatible; BBFantasy/1.0)"];
async function get(url, tries = 3) {
  for (let t = 0; t < tries; t++) {
    for (const agent of AGENTS) {
      try {
        const res = await fetch(url, { headers: { accept: "application/json", "user-agent": agent }, signal: AbortSignal.timeout(15_000) });
        if (res.ok) return await res.json();
        if (res.status === 404) return null;
        if (res.status !== 403 && res.status !== 401) break;
      } catch { /* next identity */ }
    }
    await new Promise((r) => setTimeout(r, 1200 * (t + 1)));
  }
  return null;
}
const https = (u) => String(u ?? "").replace(/^http:/, "https:");
const schools = new Map();
const school = (ref) => { if (!ref) return ""; if (!schools.has(ref)) schools.set(ref, get(ref, 2).then((c) => String(c?.shortName ?? c?.name ?? ""))); return schools.get(ref); };

// What each pick became, keyed "year:pick".
const csv = await fetch("https://github.com/nflverse/nflverse-data/releases/download/draft_picks/draft_picks.csv", { headers: { "user-agent": AGENTS[0] } }).then((r) => (r.ok ? r.text() : ""));
const [head, ...lines] = csv.split("\n");
const H = head.split(",");
const col = (n) => H.indexOf(n);
const outcome = new Map();
for (const l of lines) {
  const f = l.split(",");
  const y = Number(f[col("season")]);
  if (!(y >= FIRST)) continue;
  const n = (name) => Number(f[col(name)]) || 0;
  outcome.set(`${y}:${f[col("pick")]}`, [n("w_av"), n("games"), n("seasons_started"), n("probowls"), n("allpro"), n("age")]);
}
console.log(`nflverse rows from ${FIRST}: ${outcome.size}`);

const CATS = ["passing", "rushing", "receiving", "defensive"];
const labels = {};
const rows = [];
for (let year = FIRST; year <= LAST; year++) {
  const base = `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/${year}/draft`;
  const rounds = await get(`${base}/rounds?limit=10`);
  const picks = (rounds?.items ?? []).flatMap((r) => r.picks ?? []).filter((p) => p?.athlete?.$ref);
  let ok = 0, thin = 0;
  for (let i = 0; i < picks.length; i += 8) {
    const part = picks.slice(i, i + 8);
    const aths = await Promise.all(part.map((p) => get(https(p.athlete.$ref), 2)));
    await Promise.all(aths.map(async (a, k) => {
      const p = part[k];
      if (!a) return;
      const pos = String(a.position?.abbreviation ?? "").toUpperCase();
      if (["K", "PK", "P", "LS"].includes(pos)) return;
      const collegeId = /athletes\/(\d+)/.exec(String(a.athlete?.$ref ?? ""))?.[1] ?? "";
      const attr = (name) => { const x = (a.attributes ?? []).find((t) => t.name === name); const v = Number(x?.value ?? NaN); return Number.isFinite(v) && v > 0 ? v : 0; };
      const [sch, stats] = await Promise.all([school(https(a.college?.$ref)), collegeId ? get(`https://site.web.api.espn.com/apis/common/v3/sports/football/college-football/athletes/${collegeId}/stats`, 2) : null]);
      // His last college season, by category.
      const season = {};
      let seasons = 0;
      for (const c of stats?.categories ?? []) {
        if (!CATS.includes(c.name)) continue;
        labels[c.name] ??= c.labels ?? [];
        const all = (c.statistics ?? []).filter((s) => Number(s.season?.year) < year).sort((x, y) => Number(x.season.year) - Number(y.season.year));
        seasons = Math.max(seasons, all.length);
        const last = all[all.length - 1];
        if (last && JSON.stringify(c.labels) === JSON.stringify(labels[c.name])) season[c.name] = last.stats;
      }
      if (year < RICH && !Object.keys(season).length && !(attr("overall") > 0)) { thin++; return; }
      rows.push([year, Number(p.overall), Number(p.round), String(a.displayName ?? a.fullName ?? ""), pos, sch, Math.round(Number(a.height) * 10) / 10 || 0, Number(a.weight) || 0, collegeId, attr("grade"), attr("overall"), seasons, season, outcome.get(`${year}:${p.overall}`) ?? null]);
      ok++;
    }));
    await new Promise((r) => setTimeout(r, 150));
  }
  console.log(`${year}: ${picks.length} picks, ${ok} read, ${thin} left out (nothing to compare), ranked ${rows.filter((r) => r[0] === year && r[10] > 0).length}, with stats ${rows.filter((r) => r[0] === year && Object.keys(r[12]).length).length}, with outcome ${rows.filter((r) => r[0] === year && r[13]).length}`);
}
rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
if (rows.length >= 1200) {
  // The rows are written as one JSON string parsed at load. Written as a plain literal, 5,000+
  // rows made the type check fail ("union type too complex").
  writeFileSync("src/lib/prospect-data/past-classes.ts", `// Written by scripts/prospect-board/past-classes.mjs. Do not edit by hand.\n// [year, pick, round, name, position, school, height in, weight lb, college athlete id, pre-draft grade, pre-draft overall rank, college seasons, last college season by category, [weighted career value, games, seasons started, pro bowls, all-pro, age at draft] | null]\nimport type { PastFile } from "./types";\nconst data: PastFile = { fetchedAt: ${JSON.stringify(new Date().toISOString())}, labels: ${JSON.stringify(labels)}, rows: JSON.parse(${JSON.stringify(JSON.stringify(rows))}) as PastFile["rows"] };\nexport default data;\n`);
  console.log(`past classes written: ${rows.length} players`);
} else console.log(`only ${rows.length} players read: kept the old file`);
