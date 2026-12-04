// Prints the shape of a few public feed answers so the past-classes script can be written
// against what is really there. Run by hand from the workflow (task: probe). Writes nothing.
const AGENT = "curl/8.5.0";
async function get(url) {
  try { const r = await fetch(url, { headers: { accept: "application/json", "user-agent": AGENT }, signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : { __status: r.status }; } catch (e) { return { __error: String(e) }; }
}
const show = (label, v, n = 1500) => console.log(`\n## ${label}\n${JSON.stringify(v)?.slice(0, n)}`);
const core = "https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2025/draft";
const rounds = await get(`${core}/rounds?limit=10`);
show("rounds keys", { keys: Object.keys(rounds), count: rounds.count, first: rounds.items?.[0] && Object.keys(rounds.items[0]) });
const pick = rounds.items?.[0]?.picks?.[0];
show("first pick", pick);
const athRef = String(pick?.athlete?.$ref ?? "").replace(/^http:/, "https:");
const ath = athRef ? await get(athRef) : null;
show("draft athlete", ath && { keys: Object.keys(ath), id: ath.id, name: ath.displayName, height: ath.height, weight: ath.weight, position: ath.position?.abbreviation, athlete: ath.athlete, college: ath.college, attributes: ath.attributes });
const collegeId = /athletes\/(\d+)/.exec(String(ath?.athlete?.$ref ?? ""))?.[1];
console.log(`college athlete id: ${collegeId}`);
if (collegeId) {
  const stats = await get(`https://site.web.api.espn.com/apis/common/v3/sports/football/college-football/athletes/${collegeId}/stats`);
  show("college stats", { keys: Object.keys(stats), categories: (stats.categories ?? []).map((c) => ({ name: c.name, labels: c.labels, rows: (c.statistics ?? []).map((s) => ({ y: s.season?.year, stats: s.stats })) })) }, 3000);
}
const csv = await fetch("https://github.com/nflverse/nflverse-data/releases/download/draft_picks/draft_picks.csv", { headers: { "user-agent": AGENT } }).then((r) => (r.ok ? r.text() : `status ${r.status}`)).catch((e) => String(e));
const lines = csv.split("\n");
console.log(`\n## nflverse draft_picks: ${lines.length} lines\n${lines[0]}\n${lines.find((l) => l.startsWith("2022,1,1,")) ?? lines[lines.length - 2]}`);
