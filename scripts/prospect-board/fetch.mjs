// Fetches each sport's draft prospect board from outside the app's servers (the provider
// refuses the list to our server; see src/lib/AGENTS.md "Prospect seed") and writes
// src/lib/prospect-data/<sport>.ts. Run by .github/workflows/prospect-board.yml; the app
// picks the file up on the next Publish. Reads only: ids, name, position, school, rank,
// size, grade, photo. Plain Node 20, no dependencies.
import { writeFileSync, readFileSync, existsSync } from "node:fs";

const PATHS = { nfl: ["football", "nfl"], nba: ["basketball", "nba"], nhl: ["hockey", "nhl"], mlb: ["baseball", "mlb"] };
const AGENTS = ["curl/8.5.0", "Mozilla/5.0 (compatible; BBFantasy/1.0)"];

function draftYear(sport, at = new Date()) {
  const y = at.getUTCFullYear(), m = at.getUTCMonth() + 1;
  if (sport === "nfl") return m <= 4 ? y : y + 1;
  if (sport === "mlb") return m <= 7 ? y : y + 1;
  return m <= 6 ? y : y + 1;
}

async function get(url, tries = 3) {
  for (let t = 0; t < tries; t++) {
    for (const agent of AGENTS) {
      try {
        const res = await fetch(url, { headers: { accept: "application/json", "user-agent": agent, "accept-language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(12_000) });
        if (res.ok) return await res.json();
        if (res.status !== 403 && res.status !== 401) break;
      } catch { /* next identity */ }
    }
    await new Promise((r) => setTimeout(r, 1500 * (t + 1)));
  }
  return null;
}

// A prospect's school comes as a link; each school is read once.
const schools = new Map();
async function schoolName(a) {
  const direct = String(a.college?.shortName ?? a.college?.name ?? a.team?.shortDisplayName ?? a.team?.location ?? "");
  if (direct) return direct;
  const ref = String(a.college?.$ref ?? a.team?.$ref ?? "").replace(/^http:/, "https:");
  if (!ref) return "";
  if (!schools.has(ref)) schools.set(ref, get(ref, 2).then((c) => String(c?.shortName ?? c?.name ?? c?.shortDisplayName ?? c?.location ?? c?.displayName ?? "")));
  return schools.get(ref);
}

const num = (x) => Number(x?.value ?? x?.displayValue ?? NaN);
function overallRank(a, attrs) {
  const named = attrs.find((x) => /^overall/i.test(String(x.name ?? ""))) ?? attrs.find((x) => /overall/i.test(`${x.displayName ?? ""} ${x.abbreviation ?? ""}`));
  const loose = attrs.find((x) => /rank/i.test(String(x.name ?? "")) && !/pos/i.test(`${x.name ?? ""} ${x.abbreviation ?? ""} ${x.displayName ?? ""}`));
  for (const v of [num(named), Number(a.overallRank ?? NaN), num(loose)]) if (Number.isFinite(v) && v > 0) return v;
  return null;
}

async function board(sport) {
  const [group, league] = PATHS[sport];
  const year = draftYear(sport);
  const base = `https://sports.core.api.espn.com/v2/sports/${group}/leagues/${league}/seasons/${year}/draft`;
  const refs = [];
  let listed = null;
  for (let page = 1; page <= 4; page++) {
    const list = await get(`${base}/athletes?limit=500&page=${page}`);
    if (!list) break;
    listed = Number(list.count ?? 0);
    for (const i of list.items ?? []) { const u = String(i.$ref ?? "").replace(/^http:/, "https:"); if (u) refs.push(u); }
    if (page >= Number(list.pageCount ?? 1)) break;
  }
  if (!refs.length) return { sport, year, note: listed === null ? "list did not load" : "no prospects listed yet", rows: [] };
  const use = refs.slice(0, 600);
  const rows = [];
  let sample = null;
  for (let i = 0; i < use.length; i += 8) {
    const part = await Promise.all(use.slice(i, i + 8).map((u) => get(u, 2)));
    const names = await Promise.all(part.map((a) => (a ? schoolName(a) : "")));
    part.forEach((a, k) => {
      const name = String(a?.displayName ?? a?.fullName ?? "").trim();
      if (!a || !name) return;
      if (!sample) sample = { keys: Object.keys(a), attributes: (a.attributes ?? []).map((x) => `${x.name}|${x.abbreviation}|${x.displayValue}`), uid: a.uid, alternativeId: a.alternativeId, athlete: a.athlete?.$ref };
      const attrs = a.attributes ?? [];
      const fromUid = /~a:(\d+)/.exec(String(a.uid ?? ""))?.[1];
      const fromRef = /\/athletes\/(\d+)/.exec(String(a.athlete?.$ref ?? ""))?.[1];
      const athleteId = String(a.alternativeId ?? fromUid ?? fromRef ?? "");
      const gradeAttr = attrs.find((x) => /grade/i.test(String(x.name ?? "")));
      const grade = num(gradeAttr);
      const posRankAttr = attrs.find((x) => /^rank$/i.test(String(x.name ?? "")));
      const info = {};
      if (/^\d+$/.test(athleteId)) info.athleteId = athleteId;
      if (Number.isFinite(grade) && grade > 0) info.grade = grade;
      const size = [a.displayHeight, a.displayWeight].map((x) => String(x ?? "").trim()).filter(Boolean).join(" · ");
      if (size) info.size = size;
      if (Number(a.height) > 0) info.heightIn = Number(a.height);
      if (Number(a.weight) > 0) info.weightLb = Number(a.weight);
      const posRank = num(posRankAttr);
      if (Number.isFinite(posRank) && posRank > 0) info.posRank = posRank;
      const headshot = String(a.headshot?.href ?? "");
      if (headshot.startsWith("https://")) info.headshot = headshot;
      rows.push({
        order: i + k, espnId: String(a.id ?? ""), name,
        position: String(a.position?.abbreviation ?? a.position?.name ?? "").toUpperCase().slice(0, 6),
        school: names[k] ?? "",
        rank: overallRank(a, attrs), info,
      });
    });
    await new Promise((r) => setTimeout(r, 200));
  }
  rows.sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.order - b.order);
  return { sport, year, listed: use.length, total: listed, sample, rows: rows.map(({ order: _o, ...r }, i) => ({ ...r, rank: i + 1 })) };
}

const only = process.argv.slice(2).filter((s) => s in PATHS);
let wrote = 0;
for (const sport of only.length ? only : Object.keys(PATHS)) {
  const b = await board(sport);
  const file = `src/lib/prospect-data/${sport}.ts`;
  const enough = b.rows.length >= 20 && b.rows.length >= Math.ceil((b.listed ?? 0) * 0.9);
  const withId = b.rows.filter((r) => r.info.athleteId).length;
  console.log(`${sport} ${b.year}: provider lists ${b.total ?? 0}, read ${b.rows.length}, college ids ${withId}${b.note ? ` (${b.note})` : ""}${enough ? "" : " - kept the old file"}`);
  console.log(`  with a school: ${b.rows.filter((r) => r.school).length}`);
  if (!enough) continue;
  // Only the date changing is not a change: keep the old file so there is no empty commit.
  const head = `// Written by scripts/prospect-board/fetch.mjs. Do not edit by hand.\nimport type { BoardFile } from "./types";\nconst data: BoardFile = `;
  const prev = existsSync(file) ? readFileSync(file, "utf8") : "";
  const rowsJson = JSON.stringify(b.rows);
  if (prev.includes(`"year":${b.year},`) && prev.includes(rowsJson)) continue;
  writeFileSync(file, `${head}${JSON.stringify({ sport, year: b.year, fetchedAt: new Date().toISOString(), rows: b.rows })};\nexport default data;\n`);
  wrote++;
}
console.log(`files changed: ${wrote}`);
