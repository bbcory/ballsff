// College football rosters (FBS) from the public college feed, read outside the app's
// servers by the same GitHub job as the boards. Writes src/lib/prospect-data/cfb-rosters.ts:
// every upperclassman (the players who can enter the next draft) with his college athlete id,
// so the wider prospect pool is tied together by id. Plain Node 20, no dependencies.
import { writeFileSync, readFileSync, existsSync } from "node:fs";

const AGENTS = ["curl/8.5.0", "Mozilla/5.0 (compatible; BBFantasy/1.0)"];
async function get(url, tries = 3) {
  for (let t = 0; t < tries; t++) {
    for (const agent of AGENTS) {
      try {
        const res = await fetch(url, { headers: { accept: "application/json", "user-agent": agent }, signal: AbortSignal.timeout(15_000) });
        if (res.ok) return await res.json();
        if (res.status !== 403 && res.status !== 401) break;
      } catch { /* next identity */ }
    }
    await new Promise((r) => setTimeout(r, 1500 * (t + 1)));
  }
  return null;
}

const BASE = "https://site.api.espn.com/apis/site/v2/sports/football/college-football";
const list = await get(`${BASE}/teams?groups=80&limit=400`);
const teams = (list?.sports?.[0]?.leagues?.[0]?.teams ?? []).map((t) => t.team).filter((t) => t?.id);
console.log(`teams listed: ${teams.length}`);
// Classes that can enter the next draft: three years out of high school.
const ELIGIBLE = /^(jr|sr|junior|senior|graduate|gr|rs|redshirt)/i;
const rows = [];
const classes = new Map();
let failed = 0, sample = null;
for (let i = 0; i < teams.length; i += 6) {
  const part = await Promise.all(teams.slice(i, i + 6).map((t) => get(`${BASE}/teams/${t.id}/roster`, 2)));
  part.forEach((r, k) => {
    const team = teams[i + k];
    if (!r) { failed++; return; }
    const groups = r.athletes ?? [];
    const players = groups.flatMap((g) => (Array.isArray(g.items) ? g.items : [g]));
    for (const a of players) {
      if (!a?.id) continue;
      if (!sample) sample = { keys: Object.keys(a), experience: a.experience, position: a.position };
      const cls = String(a.experience?.displayValue ?? a.experience?.abbreviation ?? "");
      classes.set(cls, (classes.get(cls) ?? 0) + 1);
      if (!ELIGIBLE.test(cls)) continue;
      // A redshirt freshman is two years out: not eligible.
      if (/redshirt fr|rs fr|^rs$/i.test(cls)) continue;
      rows.push([String(a.id), String(a.fullName ?? a.displayName ?? "").trim(), String(a.position?.abbreviation ?? "").toUpperCase(), String(team.shortDisplayName ?? team.location ?? team.displayName ?? ""), cls, Number(a.height) || 0, Number(a.weight) || 0]);
    }
  });
  await new Promise((r) => setTimeout(r, 200));
}
console.log(`rosters failed: ${failed}; eligible players: ${rows.length}`);
console.log(`classes: ${JSON.stringify([...classes.entries()])}`);
console.log(`sample: ${JSON.stringify(sample).slice(0, 700)}`);
const file = "src/lib/prospect-data/cfb-rosters.ts";
if (teams.length >= 100 && failed <= teams.length * 0.1 && rows.length >= 1500) {
  rows.sort((a, b) => a[3].localeCompare(b[3]) || a[1].localeCompare(b[1]));
  const body = JSON.stringify(rows);
  const prev = existsSync(file) ? readFileSync(file, "utf8") : "";
  if (!prev.includes(body)) {
    writeFileSync(file, `// Written by scripts/prospect-board/rosters.mjs. Do not edit by hand.\n// [college athlete id, name, position, school, class, height in, weight lb]\nimport type { RosterFile } from "./types";\nconst data: RosterFile = { fetchedAt: ${JSON.stringify(new Date().toISOString())}, rows: ${body} };\nexport default data;\n`);
    console.log("roster file written");
  }
} else console.log("kept the old roster file");
