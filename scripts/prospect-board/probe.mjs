// One-off look at what the public feeds return (task: probe). Prints shapes only.
const get = async (u) => { try { const r = await fetch(u, { headers: { accept: "application/json", "user-agent": "curl/8.5.0" }, signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : { status: r.status }; } catch (e) { return { error: String(e) }; } };
const show = (label, v) => console.log(`PROBE ${label}: ${JSON.stringify(v).slice(0, 700)}`);
for (const y of [2026, 2027]) {
  const a = await get(`https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/seasons/${y}/draft/athletes?limit=5`);
  show(`nba ${y} draft athletes`, { count: a.count, first: a.items?.[0], status: a.status });
}
const d = await get("https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/seasons/2026/draft/athletes?limit=1");
if (d.items?.[0]?.$ref) { const one = await get(d.items[0].$ref.replace(/^http:/, "https:")); show("nba draft athlete keys", { keys: Object.keys(one), name: one.displayName, pos: one.position?.abbreviation, athlete: one.athlete?.$ref, college: one.college?.$ref, attributes: one.attributes }); }
const lead = await get("https://site.web.api.espn.com/apis/common/v3/sports/basketball/mens-college-basketball/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=true&page=1&limit=3&sort=offensive.avgPoints%3Adesc");
show("cbb stats byathlete", { keys: Object.keys(lead), pagination: lead.pagination, cats: lead.categories?.map((c) => ({ name: c.name, labels: c.labels })), first: lead.athletes?.[0] && { athlete: { id: lead.athletes[0].athlete?.id, name: lead.athletes[0].athlete?.displayName, pos: lead.athletes[0].athlete?.position?.abbreviation, team: lead.athletes[0].athlete?.teamShortName, exp: lead.athletes[0].athlete?.experience, keys: Object.keys(lead.athletes[0].athlete ?? {}) }, categories: lead.athletes[0].categories?.map((c) => ({ name: c.name, totals: c.totals })) } });
const teams = await get("https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams?limit=500&groups=50");
const list = teams.sports?.[0]?.leagues?.[0]?.teams ?? [];
show("cbb teams", { count: list.length, first: list[0]?.team && { id: list[0].team.id, name: list[0].team.displayName } });
if (list[0]?.team?.id) { const r = await get(`https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/${list[0].team.id}/roster`); show("cbb roster", { n: r.athletes?.length, first: r.athletes?.[0] && { id: r.athletes[0].id, name: r.athletes[0].displayName, pos: r.athletes[0].position?.abbreviation, exp: r.athletes[0].experience, h: r.athletes[0].height, w: r.athletes[0].weight, age: r.athletes[0].age, dob: r.athletes[0].dateOfBirth } }); }
