// Every team and every person in the game data gets a made-up name, colors and id, before any screen reads it. For pictures only: never shipped.
const CITIES = ["Harbor", "Summit", "Redrock", "Bayview", "Ironwood", "Northfield", "Cedar Falls", "Silver Lake", "Port Ember", "Kestrel", "Brookmere", "Copper Hill", "Larkspur", "Eastvale", "Granite Bay", "Fairhaven", "Juniper", "Oakridge", "Saltmarsh", "Windmere", "Foxglove", "Highwater", "Amberton", "Stonegate", "Riverbend", "Cliffside", "Mistral", "Thornbury", "Pinewatch", "Clearwater Bend", "Dunhollow", "Quarry Town"];
const NICKS = ["Tides", "Peaks", "Foxes", "Comets", "Herons", "Anvils", "Lanterns", "Otters", "Moose", "Bison", "Vipers", "Kites", "Stags", "Puffins", "Newts", "Yetis", "Moths", "Harriers", "Ibex", "Walruses", "Mules", "Geckos", "Sturgeons", "Quails", "Owls", "Pikes", "Embers", "Gales", "Narwhals", "Cobblers", "Condors", "Badgers"];
const FIRST = ["Tobin", "Arlo", "Cass", "Dex", "Emmett", "Finn", "Gus", "Hollis", "Ike", "Jory", "Kellan", "Lyle", "Milo", "Nico", "Orrin", "Pax", "Quill", "Rafe", "Soren", "Teague", "Ugo", "Van", "Wren", "Ziggy", "Bram", "Corin", "Dario", "Ellis", "Jett", "Rook"];
const LAST = ["Ashgrove", "Brindle", "Coldwater", "Dunmore", "Everly", "Fairbank", "Greyson", "Hollowell", "Ironsby", "Jessup", "Kettering", "Lockridge", "Marlowe", "Northcott", "Overby", "Pinecrest", "Quarles", "Ravenel", "Stonebrook", "Thackery", "Underhill", "Vantreese", "Wexford", "Yarbrough", "Zeller", "Bellamy", "Crane", "Deverell", "Fenwick", "Galloway", "Hatherly", "Kimbrough", "Larchmont", "Mossman", "Nettleton", "Oakes", "Sable"];
const COLORS: [string, string][] = [["#0c2340", "#e87722"], ["#500000", "#f2f2f2"], ["#0f5c4a", "#f4c542"], ["#3b1c6b", "#7fd1ff"], ["#8c1c13", "#f2a900"], ["#123c69", "#c8d6e5"], ["#1f1f24", "#4fd1a1"], ["#005f73", "#ee9b00"]];
/* eslint-disable @typescript-eslint/no-explicit-any */
const person = (i: number) => `${FIRST[(i * 7 + 3) % FIRST.length]} ${LAST[(i * 11 + Math.floor(i / LAST.length)) % LAST.length]}`;
const abOf = (city: string, used: Set<string>) => {
  const s = city.toUpperCase().replace(/[^A-Z]/g, "");
  for (let i = 2; i < s.length; i++) { const a = s.slice(0, 2) + s[i]; if (!used.has(a)) return used.add(a), a; }
  return used.add(`Q${used.size}`), `Q${used.size - 1}`;
};
export function madeUp(pack: any, nba: boolean): any {
  const used = new Set<string>(), swap = new Map<string, string>(), ids = new Map<string, string>();
  pack.teams.forEach((t: any, i: number) => {
    const city = CITIES[(i + (nba ? 7 : 0)) % CITIES.length]!, nick = NICKS[(i + (nba ? 11 : 0)) % NICKS.length]!, ab = abOf(city, used), [c, c2] = COLORS[(i + (nba ? 3 : 0)) % COLORS.length]!;
    swap.set(t.ab, ab);
    Object.assign(t, nba ? { city, n: nick, ab, c, c2, gl: `${city} Reserves` } : { ab, n: `${city} ${nick}`, nick, c, c2 });
  });
  let k = 0;
  const rename = (p: any) => {
    if (!p || typeof p !== "object") return;
    if (typeof p.n === "string" && p.n.includes(" ")) p.n = person(k++);
    if (typeof p.name === "string" && p.name.includes(" ")) p.name = person(k++);
    if ("h" in p) p.h = "";
    if ("e" in p) p.e = "";
    if ("col" in p) p.col = "State";
  };
  pack.players.forEach((p: any, i: number) => { ids.set(p.id, `mu${i}`); rename(p); });
  for (const key of ["prospects", "coaches"]) for (const p of Array.isArray(pack[key]) ? pack[key] : Object.values(pack[key] ?? {})) rename(p);
  delete pack.credit;
  // Wherever an old id or team letters stand, as a value or as a key, the new one.
  const walk = (v: any): any => Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([key, x]) => [ids.get(key) ?? swap.get(key) ?? key, walk(x)])) : typeof v === "string" ? (ids.get(v) ?? swap.get(v) ?? v) : v;
  return walk(pack);
}
const real = window.fetch.bind(window);
window.fetch = (async (input: any, init?: any) => {
  const url = String(input?.url ?? input), res = await real(input, init);
  const m = url.match(/rebuild-data\/(nba|nfl)\.v\d+\.json/);
  if (!m || !res.ok) return res;
  return new Response(JSON.stringify(madeUp(await res.json(), m[1] === "nba")), { headers: { "content-type": "application/json" } });
}) as typeof fetch;
