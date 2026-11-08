/**
 * UFC data straight from ESPN's public feeds: rankings, fighter profiles and
 * fight history, the fight card, and per-fight stats/timeline. Everything is
 * read-only and cached in memory for a short time per worker.
 */
import type {
  UfcCardEvent,
  UfcDivision,
  UfcFight,
  UfcFighter,
  UfcHistoryFight,
  UfcRank,
  UfcRankTag,
} from "./ufc-types";
import { canonicalUfcDivisions, ufcDivisionInfo, ufcWeightClass } from "./ufc-divisions";
import { englishSportsUrl } from "./sports-language";
import { assignSegments, parseFightcenterSegments } from "./ufc-card";
import { durableEvent } from "./event-snapshots.server";

const SITE = "https://site.api.espn.com/apis/site/v2/sports/mma/ufc";
const CORE = "https://sports.core.api.espn.com/v2/sports/mma";
const COMMON = "https://site.web.api.espn.com/apis/common/v3/sports/mma/ufc";

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return value;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = any;
async function getJson(url: string): Promise<J | null> {
  try {
    const res = await fetch(englishSportsUrl(url), { headers: { accept: "application/json", "accept-language": "en-US,en;q=0.9" } });
    if (!res.ok) return null;
    return (await res.json()) as J;
  } catch {
    return null;
  }
}

export const headshotUrl = (id: string) => `https://a.espncdn.com/i/headshots/mma/players/full/${id}.png`;

// ---------------------------------------------------------------- rankings

function rankRow(r: J): UfcRank {
  const a = r.athlete ?? {};
  return {
    id: String(a.id ?? ""),
    name: a.displayName ?? "",
    nickname: a.nickname ?? "",
    record: r.recordSummary ?? "",
    rank: typeof r.current === "number" ? r.current : null,
    previous: typeof r.previous === "number" ? r.previous : null,
    trend: r.trend ?? "",
    defenses: typeof r.defenses === "number" ? r.defenses : 0,
    headshot: a.id ? headshotUrl(String(a.id)) : "",
    flag: a.flag?.href ?? "",
  };
}

async function espnRankings(): Promise<UfcDivision[]> {
  return cached("espn-rankings", 3_600_000, async () => {
    const data = await getJson(`${SITE}/rankings`);
    const lists = (data?.rankings ?? []) as J[];
    const champs = new Map<string, UfcRank>();
    const out: UfcDivision[] = [];
    for (const list of lists) {
      const name = String(list.name ?? "");
      const info = ufcDivisionInfo(name);
      if (!info) continue;
      const key = info.key;
      const rows = ((list.ranks ?? []) as J[]).map(rankRow).filter((r) => r.id);
      if (/champions/i.test(name)) {
        if (rows[0]) champs.set(key, { ...rows[0], rank: 0 });
        continue;
      }
      out.push({
        key,
        title: `${info.women ? "Women's " : ""}${info.base}`,
        short: info.base,
        limit: info.limit,
        gender: info.women ? "women" : "men",
        p4p: info.p4p,
        champion: null,
        ranks: rows,
      });
    }
    for (const div of out) {
      const champ = champs.get(div.key) ?? null;
      div.champion = champ;
      if (champ) div.ranks = div.ranks.filter((r) => r.id !== champ.id);
    }
    // P4P lists first, then men's divisions, then women's.
    return out.sort((a, b) => Number(b.p4p) - Number(a.p4p) || Number(a.gender === "women") - Number(b.gender === "women"));
  });
}

// Official UFC.com rankings (the source ESPN mirrors, updated right after events),
// enriched with ESPN ids for headshots, records and flags. Stored in the database
// by a scheduled job; the app reads the stored copy.
const decode = (t: string) =>
  t.replace(/&#0?39;/g, "'").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const norm = (t: string) =>
  t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");

export async function fetchOfficialRankings(): Promise<UfcDivision[]> {
  const res = await fetch("https://www.ufc.com/rankings", { headers: { "user-agent": "Mozilla/5.0", "accept-language": "en-US,en;q=0.9" } });
  if (!res.ok) throw new Error(`ufc.com ${res.status}`);
  const html = await res.text();
  const espn = await espnRankings().catch(() => [] as UfcDivision[]);
  const byName = new Map<string, UfcRank>();
  for (const d of espn) for (const r of [...(d.champion ? [d.champion] : []), ...d.ranks]) byName.set(norm(r.name), r);
  // Anyone ESPN's (older) board lacks: find them via ESPN search + profile.
  const names = new Set<string>();
  for (const m of html.matchAll(/<a href="\/athlete\/[^"]*"[^>]*>([^<]+)<\/a>/g)) names.add(decode(m[1] ?? ""));
  const missing = [...names].filter((n) => n && !byName.has(norm(n)));
  for (let i = 0; i < missing.length; i += 10) {
    await Promise.all(missing.slice(i, i + 10).map(async (name) => {
      const found = await cached(`espn-lookup:${norm(name)}`, 7 * 86_400_000, async () => {
        const res = await getJson(`https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(name)}&limit=5&type=player`);
        const hits = ((res?.results ?? []) as J[]).flatMap((r) => (r.contents ?? []) as J[]);
        const hit = hits.find((h) => h.description === "MMA" && norm(h.displayName ?? "") === norm(name)) ?? hits.find((h) => h.description === "MMA");
        const id = String(hit?.uid ?? "").match(/a:(\d+)/)?.[1];
        if (!id) return null;
        const a = (await getJson(`${COMMON}/athletes/${id}`))?.athlete;
        const rec = ((a?.statsSummary?.statistics ?? []) as J[]).find((x) => x.name === "wins-losses-draws")?.displayValue;
        return { id, nickname: a?.nickname ?? "", record: rec ?? "", flag: a?.flag?.href ?? "" };
      });
      if (found) byName.set(norm(name), { ...found, name, rank: null, previous: null, trend: "", defenses: 0, headshot: headshotUrl(found.id) });
    }));
  }
  const person = (name: string, rank: number | null, previous: number | null): UfcRank => {
    const e = byName.get(norm(name));
    return {
      id: e?.id ?? `ufc-${norm(name)}`,
      name,
      nickname: e?.nickname ?? "",
      record: e?.record ?? "",
      rank,
      previous,
      trend: previous == null || rank == null ? "" : previous > rank ? "up" : previous < rank ? "down" : "",
      defenses: e?.defenses ?? 0,
      headshot: e?.headshot ?? "",
      flag: e?.flag ?? "",
    };
  };
  const out: UfcDivision[] = [];
  const seen = new Set<string>();
  for (const chunk of html.split('view-grouping-header">').slice(1)) {
    const raw = decode(chunk.slice(0, chunk.indexOf("<")));
    if (!raw || seen.has(raw)) continue;
    seen.add(raw);
    const info = ufcDivisionInfo(raw);
    if (!info) continue;
    const { women, p4p, base, key } = info;
    const champName: string | undefined = chunk.match(/rankings--athlete--champion[\s\S]*?<h5><a[^>]*>([^<]+)<\/a>/)?.[1];
    const ranks: UfcRank[] = [];
    for (const m of chunk.matchAll(/weight-class-rank">\s*(\d+)\s*<\/td>[\s\S]*?views-field-title"><a[^>]*>([^<]+)<\/a>[\s\S]*?rank-change">([^<]*)<\/td>/g)) {
      const rank = Number(m[1]);
      const ch = decode(m[3] ?? "");
      const n = Number(ch.match(/(\d+)/)?.[1] ?? 0);
      const previous = /increase/i.test(ch) ? rank + n : /decrease/i.test(ch) ? rank - n : /nr|new/i.test(ch) ? null : rank;
      ranks.push(person(decode(m[2] ?? ""), rank, previous));
    }
    if (!ranks.length) continue;
    out.push({
      key,
      title: `${women ? "Women's " : ""}${base}`,
      short: base,
      limit: espn.find((d) => d.key === key)?.limit ?? "",
      gender: women ? "women" : "men",
      p4p,
      champion: champName && !p4p ? person(decode(champName), 0, 0) : null,
      ranks,
    });
  }
  if (out.length < 8) throw new Error("ufc.com parse failed");
  return out.sort((a, b) => Number(b.p4p) - Number(a.p4p) || Number(a.gender === "women") - Number(b.gender === "women"));
}

export async function syncUfcRankings() {
  const data = await fetchOfficialRankings();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("ufc_rankings_snapshot")
    .upsert({ id: 1, data: data as never, source: "ufc.com", fetched_at: new Date().toISOString() });
  if (error) throw error;
  cache.delete("rankings");
  return { divisions: data.length };
}

export async function getUfcRankings(): Promise<UfcDivision[]> {
  return cached("rankings", 10 * 60_000, async () => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data } = await supabaseAdmin.from("ufc_rankings_snapshot").select("data").eq("id", 1).maybeSingle();
      if (data?.data && Array.isArray(data.data) && data.data.length) {
        const normalized = canonicalUfcDivisions(data.data as unknown as UfcDivision[]);
        if (normalized.length >= 8) return normalized;
      }
      await syncUfcRankings();
      const fresh = (await supabaseAdmin.from("ufc_rankings_snapshot").select("data").eq("id", 1).maybeSingle()).data?.data;
      return Array.isArray(fresh) ? canonicalUfcDivisions(fresh as unknown as UfcDivision[]) : espnRankings();
    } catch {
      return espnRankings();
    }
  });
}

export async function ufcRankIndex(): Promise<Map<string, UfcRankTag>> {
  const divisions = await getUfcRankings().catch(() => [] as UfcDivision[]);
  const map = new Map<string, UfcRankTag>();
  for (const div of divisions) {
    const entries = [...(div.champion ? [div.champion] : []), ...div.ranks];
    for (const r of entries) {
      const tag = map.get(r.id) ?? { champion: false, rank: null, p4p: null, division: "" };
      if (div.p4p) tag.p4p = r.rank;
      else {
        tag.division = div.title;
        if (r.rank === 0) tag.champion = true;
        else if (r.rank != null) tag.rank = r.rank;
      }
      map.set(r.id, tag);
    }
  }
  return map;
}

// ---------------------------------------------------------------- fighters

function streakOf(history: UfcHistoryFight[]): string {
  const done = history.filter((h) => h.result === "W" || h.result === "L");
  if (!done.length) return "";
  const first = done[0]!.result;
  let n = 0;
  for (const h of done) {
    if (h.result !== first) break;
    n++;
  }
  return `${first}${n}`;
}

/** Fight IDs the event's fight card labels as title fights ("... - Title Fight"). */
function eventTitleFights(eventId: string): Promise<Set<string>> {
  return cached(`titles:${eventId}`, 24 * 3_600_000, async () => {
    const d = await getJson(`${COMMON}/fightcenter/${eventId}`);
    const out = new Set<string>();
    const cards = d?.cards ? (Array.isArray(d.cards) ? d.cards : Object.values(d.cards)) as J[] : [];
    for (const card of cards) for (const c of (card.competitions ?? []) as J[]) {
      const labels = [c.note ?? "", ...((c.types ?? []) as J[]).map((t) => t.text ?? "")].join(" ");
      if (/title/i.test(labels) && !/eliminator/i.test(labels)) out.add(String(c.id));
    }
    return out;
  });
}

async function historyFight(item: J, fighterId: string): Promise<UfcHistoryFight | null> {
  const compRef = item.competition?.$ref as string | undefined;
  if (!compRef) return null;
  const comp = await getJson(compRef);
  if (!comp) return null;
  const me = ((comp.competitors ?? []) as J[]).find((c) => String(c.id) === fighterId);
  const opp = ((comp.competitors ?? []) as J[]).find((c) => String(c.id) !== fighterId);
  const [status, oppAthlete, event] = await Promise.all([
    comp.status?.$ref ? getJson(comp.status.$ref) : null,
    opp?.athlete?.$ref ? getJson(opp.athlete.$ref) : null,
    item.event?.$ref ? cached(`ev:${item.event.$ref}`, 24 * 3_600_000, () => getJson(item.event.$ref)) : null,
  ]);
  const eventId = /events\/(\d+)/.exec(String(item.event?.$ref ?? compRef))?.[1];
  const titles = eventId ? await eventTitleFights(eventId).catch(() => new Set<string>()) : new Set<string>();
  const played = Boolean(item.played);
  const completed = Boolean(status?.type?.completed);
  const result: UfcHistoryFight["result"] = !played || !completed
    ? "-"
    : me?.winner
      ? "W"
      : opp?.winner
        ? "L"
        : "D";
  return {
    id: String(comp.id ?? ""),
    date: comp.date ?? "",
    event: event?.shortName ?? event?.name ?? "",
    opponentId: String(opp?.id ?? ""),
    opponent: oppAthlete?.displayName ?? "",
    opponentHeadshot: opp?.id ? headshotUrl(String(opp.id)) : "",
    weightClass: ufcWeightClass(comp.type?.text ?? ""),
    result,
    method: status?.result?.shortDisplayName ?? status?.result?.displayName ?? "",
    methodDetail: status?.result?.displayDescription ?? "",
    round: status?.period ?? null,
    time: status?.displayClock && status.displayClock !== "-" ? status.displayClock : "",
    rounds: Number(comp.format?.regulation?.periods ?? 0) || null,
    compRef: compRef.split("?")[0]!.replace("http://", "https://"),
    titleFight: titles.has(String(comp.id ?? "")),
  };
}

export async function getUfcFighter(id: string): Promise<UfcFighter | null> {
  if (!/^\d+$/.test(id)) return null;
  // A profile takes ~30 upstream reads; one stored copy serves every server for 6 hours.
  return durableEvent<UfcFighter>(`ufc-fighter:${id}`, 6 * 3_600_000, async () => {
    const f = await buildUfcFighter(id);
    return f ? { value: f, meta: { sport: "ufc", kind: "profile", rows: f.history.length } } : null;
  });
}

async function buildUfcFighter(id: string): Promise<UfcFighter | null> {
  return cached(`fighter:${id}`, 3_600_000, async () => {
    const [profile, log, ranks] = await Promise.all([
      getJson(`${COMMON}/athletes/${id}`),
      getJson(`${CORE}/leagues/ufc/athletes/${id}/eventlog?lang=en&limit=100`),
      ufcRankIndex(),
    ]);
    const a = profile?.athlete;
    if (!a) return null;
    const items = ((log?.events?.items ?? []) as J[]).map((item) => ({
      item,
      compId: Number(String(item.competition?.$ref ?? "").match(/competitions\/(\d+)/)?.[1] ?? 0),
    }));
    // Competition ids grow over time, so the largest are the most recent.
    items.sort((x, y) => y.compId - x.compId);
    const upcoming = items.filter((x) => !x.item.played).slice(0, 1);
    const past = items.filter((x) => x.item.played).slice(0, 6);
    const [next, ...history] = await Promise.all([
      upcoming[0] ? historyFight(upcoming[0].item, id) : Promise.resolve(null),
      ...past.map((x) => historyFight(x.item, id)),
    ]);
    const fights = history.filter(Boolean) as UfcHistoryFight[];
    const stats = ((a.statsSummary?.statistics ?? []) as J[]);
    const stat = (name: string) => stats.find((s) => s.name === name)?.displayValue ?? "";
    return {
      id,
      name: a.displayName ?? "",
      nickname: a.nickname ?? "",
      headshot: a.headshot?.href ?? headshotUrl(id),
      flag: a.flag?.href ?? "",
      country: a.citizenship ?? "",
      record: stat("wins-losses-draws"),
      koRecord: stat("tkos-tkoLosses"),
      subRecord: stat("submissions-submissionLosses"),
      age: a.age ?? null,
      height: a.displayHeight ?? "",
      weight: a.displayWeight ?? "",
      reach: a.displayReach ?? "",
      stance: a.stance?.text ?? "",
      style: a.displayFightingStyle ?? "",
      team: a.association?.name ?? "",
      weightClass: ufcWeightClass(a.weightClass?.text ?? ""),
      rank: ranks.get(id) ?? null,
      streak: streakOf(fights),
      history: fights,
      next: next && next.date && new Date(next.date).getTime() > Date.now() - 86_400_000 ? next : null,
    };
  });
}

// ---------------------------------------------------------------- fight card

function recordOf(c: J) {
  return ((c.records ?? []) as J[]).find((r) => r.type === "total")?.summary ?? ((c.records ?? []) as J[])[0]?.summary ?? "";
}

async function scoreboardFor(date: string): Promise<J[]> {
  const key = date.replaceAll("-", "");
  return cached(`sb:${key}`, 20_000, async () => ((await getJson(`${SITE}/scoreboard?dates=${key}`))?.events ?? []) as J[]);
}

/** Fightcenter card split (segments, start times, broadcasts) for one event. */
function fightcenterSegments(eventId: string) {
  return cached(`fc:${eventId}`, 10 * 60_000, async () => parseFightcenterSegments(await getJson(`${COMMON}/fightcenter/${eventId}`)));
}

export async function getUfcCard(date: string): Promise<UfcCardEvent[]> {
  const [events, ranks] = await Promise.all([scoreboardFor(date), ufcRankIndex()]);
  return Promise.all(events.map(async (ev) => {
    const comps = (ev.competitions ?? []) as J[];
    const segments = ev.id ? await fightcenterSegments(String(ev.id)).catch(() => []) : [];
    // The feed lists the main event last; segments are assigned main-event-first.
    const mainFirst = [...comps].reverse().map((c) => String(c.id ?? ""));
    const segmentOf = assignSegments(mainFirst, segments);
    const titles = ev.id ? await eventTitleFights(String(ev.id)).catch(() => new Set<string>()) : new Set<string>();
    const fights = comps.map((comp) => {
      const segment = segmentOf.get(String(comp.id ?? "")) ?? "Prelims";
      const status = comp.status ?? {};
      const state = status.type?.state === "in" ? "in" : status.type?.state === "post" ? "post" : "pre";
      const rounds = comp.format?.regulation?.periods ?? 3;
      const fighters = ((comp.competitors ?? []) as J[]).map((c) => {
        const id = String(c.id ?? "");
        return {
          id,
          name: c.athlete?.displayName ?? "",
          short: c.athlete?.shortName ?? "",
          record: recordOf(c),
          flag: c.athlete?.flag?.href ?? "",
          country: c.athlete?.flag?.alt ?? "",
          headshot: id ? headshotUrl(id) : "",
          winner: Boolean(c.winner),
          rank: ranks.get(id) ?? null,
        };
      });
      return {
        id: String(comp.id ?? ""),
        segment,
        weightClass: ufcWeightClass(comp.type?.abbreviation ?? comp.type?.text ?? ""),
        rounds,
        // The card's own label wins (interim and vacant titles); 5 rounds with a champion is the fallback.
        title: titles.size > 0 ? titles.has(String(comp.id ?? "")) : rounds === 5 && fighters.some((f) => f.rank?.champion),
        state,
        period: status.period ?? 0,
        clock: status.displayClock && status.displayClock !== "-" ? status.displayClock : "",
        detail: status.type?.shortDetail ?? "",
        start: comp.startDate ?? comp.date ?? "",
        broadcast: comp.broadcasts?.[0]?.names?.[0] ?? comp.broadcast ?? "",
        fighters,
      } as UfcCardEvent["fights"][number];
    });
    return {
      id: String(ev.id ?? ""),
      name: ev.name ?? "",
      short: ev.shortName ?? "",
      date: ev.date ?? "",
      venue: [comp0(ev)?.venue?.fullName, comp0(ev)?.venue?.address?.city].filter(Boolean).join(" · "),
      segments: segments.map((sg) => ({ label: sg.label, start: sg.start, broadcast: sg.broadcast })),
      fights: fights.reverse(),
    };
  }));
}
const comp0 = (ev: J) => ((ev.competitions ?? []) as J[])[0];

// ---------------------------------------------------------------- one fight

type StatRow = UfcFight["stats"][number];
const n = (m: Map<string, string>, ...keys: string[]) => keys.reduce((s, k) => s + (Number(m.get(k) ?? 0) || 0), 0);
const secs = (v: string | undefined) => {
  const [mm, ss] = String(v ?? "").split(":").map(Number);
  return (mm || 0) * 60 + (ss || 0);
};
/** Fighter-vs-fighter rows. Head/body/legs add distance, clinch and ground strikes together. */
function buildStatRows(stats: Map<string, string>[]): StatRow[] {
  const pair = (label: string, group: StatRow["group"], landed: string[], attempted?: string[]): StatRow => ({
    label,
    group,
    values: stats.map((m) => (attempted ? `${n(m, ...landed)}/${n(m, ...attempted)}` : String(n(m, ...landed)))),
    raw: stats.map((m) => n(m, ...landed)),
  });
  const pct = (label: string, landed: string, attempted: string): StatRow => {
    const vals = stats.map((m) => { const a = n(m, attempted); return a ? Math.round((n(m, landed) / a) * 100) : 0; });
    return { label, group: "main", values: vals.map((v) => `${v}%`), raw: vals };
  };
  const ctrl = stats.map((m) => secs(m.get("TIC")));
  const rows: StatRow[] = [
    pair("Knockdowns", "main", ["KD"]),
    pair("Sig. strikes", "main", ["SSL"], ["SSA"]),
    pct("Sig. accuracy", "SSL", "SSA"),
    pair("Takedowns", "main", ["TDL"], ["TDA"]),
    { label: "Control", group: "main", values: stats.map((m) => m.get("TIC") || "0:00"), raw: ctrl },
    pair("Sub attempts", "main", ["SM"]),
    pair("Total strikes", "main", ["TSL"], ["TSA"]),
    pair("Head", "target", ["SIGDISTHSL", "SCHL", "SGHL"]),
    pair("Body", "target", ["SIGDISTBSL", "SCBL", "SGBL"]),
    pair("Legs", "target", ["SIGDISTLSL", "SCLL", "SGLL"]),
    pair("Distance", "position", ["SIGDISTHSL", "SIGDISTBSL", "SIGDISTLSL"]),
    pair("Clinch", "position", ["SCHL", "SCBL", "SCLL"]),
    pair("Ground", "position", ["SGHL", "SGBL", "SGLL"]),
    pair("Reversals", "main", ["RV"]),
  ];
  return rows.filter((r) => r.group !== "main" || r.label === "Knockdowns" || r.label === "Sig. strikes" || r.raw.some((v) => v > 0));
}

async function competitorStats(ref: string | undefined) {
  if (!ref) return new Map<string, string>();
  const d = await getJson(ref);
  const map = new Map<string, string>();
  for (const cat of (d?.splits?.categories ?? []) as J[]) {
    for (const s of (cat.stats ?? []) as J[]) map.set(String(s.abbreviation ?? "").trim(), String(s.displayValue ?? ""));
  }
  return map;
}

export async function getUfcFight(externalId: string, date: string): Promise<UfcFight | null> {
  const fresh = (f: UfcFight | null) => (!f || f.state === "in" ? 4_000 : f.state === "pre" ? 5 * 60_000 : 3_600_000);
  return durableEvent<UfcFight>(`ufc-fight:${externalId}`, fresh, async () => {
    const f = await buildUfcFight(externalId, date);
    return f ? { value: f, meta: { sport: "ufc", kind: "detail", state: f.state === "in" ? "in" : f.state, liveCount: f.state === "in" ? 1 : 0, rows: f.timeline.length } } : null;
  });
}

async function buildUfcFight(externalId: string, date: string): Promise<UfcFight | null> {
  const events = await scoreboardFor(date);
  const ev = events.find((e) => ((e.competitions ?? []) as J[]).some((c) => String(c.id) === externalId));
  if (!ev) return null;
  const card = (await getUfcCard(date)).find((c) => c.id === String(ev.id));
  const fight = card?.fights.find((f) => f.id === externalId);
  if (!card || !fight) return null;
  const base = `${CORE}/leagues/ufc/events/${ev.id}/competitions/${externalId}`;
  const live = fight.state !== "pre";
  const ttl = fight.state === "in" ? 6_000 : fight.state === "post" ? 3_600_000 : 300_000;
  return cached(`fight:${externalId}:${fight.state}`, ttl, async () => {
    const [status, plays, stats] = await Promise.all([
      live ? getJson(`${base}/status?lang=en`) : null,
      live ? getJson(`${base}/plays?lang=en&limit=100`) : null,
      live
        ? Promise.all(fight.fighters.map((f) => competitorStats(`${base}/competitors/${f.id}/statistics?lang=en`)))
        : Promise.resolve([] as Map<string, string>[]),
    ]);
    const statRows = stats.length === 2 && stats.some((m) => m.size) ? buildStatRows(stats) : [];
    const timeline = ((plays?.items ?? []) as J[]).map((p, i) => ({
      id: String(p.id ?? i),
      type: String(p.type?.text ?? ""),
      round: p.period?.number ?? 0,
      clock: p.clock?.displayValue && p.clock.displayValue !== "-" ? p.clock.displayValue : "",
    }));
    return {
      ...fight,
      event: card.name,
      venue: card.venue,
      result: status?.result
        ? {
            method: status.result.shortDisplayName ?? status.result.displayName ?? "",
            detail: status.result.displayDescription ?? "",
            round: status.period ?? null,
            time: status.displayClock && status.displayClock !== "-" ? status.displayClock : "",
          }
        : null,
      stats: statRows,
      timeline,
    };
  });
}

/** A fighter's full fight log (most recent first), for Stubs matchup search. */
export async function getUfcFightLog(id: string, limit = 40, fresh = false): Promise<UfcHistoryFight[]> {
  return cached(`fightlog3:${id}:${limit}`, fresh ? 0 : 6 * 3_600_000, async () => {
    const log = await getJson(`${CORE}/leagues/ufc/athletes/${id}/eventlog?lang=en&limit=200`);
    const items = ((log?.events?.items ?? []) as J[])
      .filter((item) => item.played)
      .map((item) => ({ item, compId: Number(String(item.competition?.$ref ?? "").match(/competitions\/(\d+)/)?.[1] ?? 0) }))
      .sort((x, y) => y.compId - x.compId)
      .slice(0, limit);
    const fights = await Promise.all(items.map((x) => historyFight(x.item, id).catch(() => null)));
    return fights.filter(Boolean) as UfcHistoryFight[];
  });
}

export type UfcFightStats = { kd: number; sigLanded: number; tdLanded: number; ctrl: number };

/** Per-fighter totals for one bout (knockdowns, significant strikes, takedowns). */
export async function getUfcFightStats(compRef: string, fighterId: string): Promise<UfcFightStats | null> {
  return cached(`fstats:${compRef}:${fighterId}`, 24 * 3_600_000, async () => {
    const d = await getJson(`${compRef}/competitors/${fighterId}/statistics`);
    const stats = ((d?.splits?.categories ?? []) as J[]).flatMap((c) => (c.stats ?? []) as J[]);
    if (!stats.length) return null;
    const v = (n: string) => Number(stats.find((s) => s.name === n)?.value ?? 0) || 0;
    return { kd: v("knockDowns"), sigLanded: v("sigStrikesLanded"), tdLanded: v("takedownsLanded"), ctrl: v("timeInControl") };
  });
}
