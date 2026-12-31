/**
 * NASCAR, F1, golf and tennis for the Scores area. These are fields/draws,
 * not home-vs-away games, so they read straight from their providers into
 * shared event shapes instead of sport_games:
 *  - NASCAR: cf.nascar.com (schedule, live timing, lap notes, results, points)
 *  - F1: ESPN calendar + OpenF1 (timing, tyres, pits, race control, weather) + Jolpica standings
 *  - Golf: ESPN leaderboard (hole-by-hole, tee times, course)
 *  - Tennis: ESPN draws (set scores, courts, seeds)
 * Short per-isolate cache keeps provider load proportional to viewers.
 */
import type {
  EventCard,
  EventDetail,
  EventStandings,
  EventState,
  FeedItem,
  FieldRow,
  InfoItem,
  TennisMatch,
  TennisSide,
  Weather,
  FlagEvent,
  ChartSeries,
  EventProfile,
} from "./event-sports-types";
import { f1Points, golfCutRule, golfLeaderLine, nascarBehind, nascarFinishPoints, nascarGap, nascarStageCountdown, nascarStageEnds, nascarStagePoints, pickSession, projectStandings, projectedCut, cutStatus, tennisChampionLine, toPar } from "./event-math";
import { englishSportsUrl } from "./sports-language";
import { settleBoard } from "./event-feed-health";
import { durableEvent } from "./event-snapshots.server";
import { easternYear, keepFinished, offSeason } from "./season-turn";

export type EventSport = "nascar" | "f1" | "golf" | "tennis";

const cache = new Map<string, { at: number; value: unknown }>();
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const value = await load();
  cache.set(key, { at: Date.now(), value });
  if (cache.size > 300) cache.delete(cache.keys().next().value as string);
  return value;
}

async function json<T = any>(url: string, tries = 3): Promise<T | null> {
  try {
    const res = await fetch(englishSportsUrl(url), { headers: { accept: "application/json", "accept-language": "en-US,en;q=0.9", "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/124 Safari/537.36" } });
    // OpenF1 allows a few requests per second; back off briefly instead of dropping data.
    if (res.status === 429 && tries > 1) {
      await new Promise((r) => setTimeout(r, 450 * (4 - tries)));
      return json<T>(url, tries - 1);
    }
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const ESPN = "https://site.api.espn.com/apis/site/v2/sports";
const espnState = (s: any): EventState => (s?.type?.state === "in" ? "in" : s?.type?.state === "post" ? "post" : "pre");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

const WX: Record<number, string> = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Snow", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorms", 96: "Thunderstorms", 99: "Thunderstorms" };

/** Current conditions at the venue (Open-Meteo, free). Tries each place name until one geocodes. */
async function weatherAt(places: string[]): Promise<Weather | null> {
  const names = [...new Set(places.map((p) => p.trim()).filter(Boolean))];
  if (!names.length) return null;
  return cached(`wx:${names.join("|")}`, 30 * 60_000, async () => {
    for (const name of names) {
      const g = await json<any>(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`);
      const loc = g?.results?.[0];
      if (!loc) continue;
      const f = await json<any>(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,wind_speed_10m,weather_code&hourly=precipitation_probability&forecast_days=2&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto`);
      if (!f?.current) continue;
      const times: string[] = f.hourly?.time ?? [];
      const idx = Math.max(0, times.findIndex((t) => t >= String(f.current.time).slice(0, 13)));
      const next: number[] = (f.hourly?.precipitation_probability ?? []).slice(idx, idx + 6).filter((v: unknown) => typeof v === "number");
      return {
        tempF: Math.round(f.current.temperature_2m),
        windMph: Math.round(f.current.wind_speed_10m),
        rainPct: next.length ? Math.max(...next) : null,
        summary: WX[f.current.weather_code] ?? "",
      } satisfies Weather;
    }
    return null;
  });
}
/** "Talladega Superspeedway" → also try "Talladega". */
function placeGuesses(...names: Array<string | undefined>) {
  const out: string[] = [];
  for (const n of names) {
    if (!n) continue;
    out.push(n.split(",")[0]!);
    out.push(n.replace(/\b((super)?speedway|raceway|motor|international|circuit|street|grand prix|golf|club|course|country|resort|national|links|tpc|the|de|of|at)\b/gi, "").replace(/\s+/g, " ").trim().split(" ").slice(0, 2).join(" "));
  }
  return out.filter(Boolean);
}

// ───────────────────────── NASCAR ─────────────────────────

const NASCAR_SERIES: Record<string, number> = { "": 1, xfinity: 2, truck: 3 };
const NASCAR = "https://cf.nascar.com";
const FLAGS: Record<number, string> = { 1: "Green", 2: "Yellow", 3: "Red", 4: "White", 5: "Checkered", 8: "Warm-up", 9: "Not active" };
const MAKES: Record<string, string> = { Chv: "Chevrolet", Frd: "Ford", Tyt: "Toyota", Ram: "Ram" };
/** Manufacturer brand colors for row badges. */
const MAKE_COLORS: Record<string, string> = { Chevrolet: "#D1A02A", Ford: "#2B5DB5", Toyota: "#E0182D", Ram: "#8A939C" };
const makeColor = (m?: string) => MAKE_COLORS[MAKES[m ?? ""] ?? m ?? ""] ?? MAKE_COLORS[Object.keys(MAKE_COLORS).find((k) => (m ?? "").includes(k)) ?? ""] ?? "#6B7280";

function nascarYear(date?: string) {
  return Number((date ?? new Date().toISOString()).slice(0, 4));
}

/** NASCAR race times are Eastern wall-clock without an offset. */
function easternIso(local: string) {
  if (!local) return "";
  const guess = new Date(`${local}Z`);
  const offset = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", timeZoneName: "shortOffset" })
    .formatToParts(guess)
    .find((p) => p.type === "timeZoneName")?.value ?? "GMT-4";
  const hours = Number(offset.replace("GMT", "")) || -4;
  return new Date(guess.getTime() - hours * 3_600_000).toISOString();
}

async function nascarSchedule(series: number, year: number) {
  const list = await cached(`nascar:list:${year}`, 10 * 60_000, () => json<Record<string, any[]>>(`${NASCAR}/cacher/${year}/race_list_basic.json`));
  return (list?.[`series_${series}`] ?? []).filter((r) => r.race_type_id === 1 || r.race_type_id === 2);
}

/** The season on show, oldest first: until the new one's first race the finished one stays, with the new schedule after it. */
async function nascarSeasons(series: number): Promise<{ year: number; races: any[] }> {
  const year = easternYear();
  const next = await nascarSchedule(series, year);
  if (!keepFinished(next.map((r) => easternIso(r.race_date ?? r.date_scheduled)))) return { year, races: next };
  return { year: year - 1, races: [...(await nascarSchedule(series, year - 1)), ...next] };
}

async function nascarLive() {
  return cached("nascar:live", 3_000, () => json<any>(`${NASCAR}/live/feeds/live-feed.json`));
}

function raceState(race: any, live: any): EventState {
  if (live && live.race_id === race.race_id && live.run_type === 3 && live.flag_state !== 9) return "in";
  if (race.winner_driver_id || (race.number_of_leaders ?? 0) > 0 || (race.actual_laps && race.average_speed)) return "post";
  const start = Date.parse(easternIso(race.race_date ?? race.date_scheduled));
  return Number.isFinite(start) && Date.now() > start + 6 * 3_600_000 ? "post" : "pre";
}

async function nascarBoard(competition: string): Promise<EventCard[]> {
  const series = NASCAR_SERIES[competition] ?? 1;
  const [{ races }, live] = await Promise.all([nascarSeasons(series), nascarLive()]);
  return races.map((r) => {
    const state = raceState(r, live);
    const liveHere = live && live.race_id === r.race_id ? live : null;
    const leader = liveHere?.vehicles?.find((v: any) => v.running_position === 1);
    return {
      id: String(r.race_id),
      name: r.race_name,
      venue: r.track_name,
      start: easternIso(r.race_date ?? r.date_scheduled),
      state,
      detail: liveHere
        ? `${liveHere.run_name} · Lap ${liveHere.lap_number}${liveHere.laps_in_race < 900 ? `/${liveHere.laps_in_race}` : ""} · ${FLAGS[liveHere.flag_state] ?? ""}`
        : state === "post"
          ? `Final · ${r.actual_laps ?? r.scheduled_laps} laps`
          : `${r.scheduled_laps} laps · ${r.scheduled_distance} mi`,
      headline: leader ? `Leader: #${leader.vehicle_number} ${leader.driver.full_name}` : r.winner_driver_id ? "" : "",
      major: /daytona 500|coca-cola 600|southern 500|brickyard/i.test(r.race_name),
    } satisfies EventCard;
  });
}

async function nascarDetail(competition: string, raceId: string, session: string): Promise<EventDetail | null> {
  const series = NASCAR_SERIES[competition] ?? 1;
  const { races } = await nascarSeasons(series);
  const race = races.find((r) => String(r.race_id) === raceId);
  if (!race) return null;
  const year = nascarYear(race.race_date ?? race.date_scheduled);
  const [live, weekend, notes] = await Promise.all([
    nascarLive(),
    cached(`nascar:wk:${raceId}`, 60_000, () => json<any>(`${NASCAR}/cacher/${year}/${series}/${raceId}/weekend-feed.json`)),
    cached(`nascar:notes:${raceId}`, 10_000, () => json<any>(`${NASCAR}/cacher/${year}/${series}/${raceId}/lap-notes.json`)),
  ]);
  const wr = weekend?.weekend_race?.[0] ?? race;
  const liveHere = live && live.race_id === race.race_id ? live : null;
  const runs: any[] = weekend?.weekend_runs ?? [];
  const sessions = [
    ...runs
      .filter((r) => r.run_type !== 3)
      .map((r) => ({ id: String(r.run_id), label: shortRun(r.run_name), state: (r.results?.length ? "post" : "pre") as EventState, start: easternIso(r.run_date ?? "") })),
    { id: "race", label: "Race", state: raceState(race, live), start: easternIso(race.race_date) },
  ];
  const pick = session || (liveHere && liveHere.run_type !== 3 ? String(liveHere.run_id) : "race");
  let rows: FieldRow[] = [];
  let columns: string[] = [];
  let mainLabel = "Int";
  const liveForPick = liveHere && (pick === "race" ? liveHere.run_type === 3 : String(liveHere.run_id) === pick);

  if (liveForPick) {
    columns = ["Behind", "Led", "+/-", "Last", "Pits"];
    const sorted = [...(liveHere.vehicles ?? [])].sort((a: any, b: any) => a.running_position - b.running_position);
    rows = sorted
      .map((v: any, i: number) => {
        const led = (v.laps_led ?? []).reduce((s: number, r: any) => s + Math.max(0, (r.end_lap ?? 0) - (r.start_lap ?? 0) + 1), 0);
        const move = v.starting_position && v.running_position ? v.starting_position - v.running_position : 0;
        const stops = (v.pit_stops ?? []) as any[];
        const lastOut = stops.length ? Number(stops[stops.length - 1]?.pit_out_lap ?? 0) : 0;
        const sincePit = lastOut > 0 && liveHere.lap_number ? Math.max(0, liveHere.lap_number - lastOut) : null;
        const onPitRoad = v.status === 1 && v.is_on_track === false;
        return {
          id: String(v.driver?.driver_id ?? v.vehicle_number),
          pos: String(v.running_position),
          name: v.driver?.full_name ?? `#${v.vehicle_number}`,
          sub: `#${v.vehicle_number} · ${MAKES[v.vehicle_manufacturer] ?? v.vehicle_manufacturer ?? ""}${onPitRoad ? " · On pit road" : v.sponsor_name ? ` · ${v.sponsor_name}` : ""}`,
          main: v.running_position === 1 ? "Leader" : nascarGap(v.delta),
          cells: [
            i === 0 ? "—" : nascarBehind(v.delta, sorted[i - 1]?.delta),
            String(led),
            move ? `${move > 0 ? "+" : ""}${move}` : "0",
            v.last_lap_time ? Number(v.last_lap_time).toFixed(3) : "—",
            `${stops.length}${sincePit != null ? ` · ${sincePit}L` : ""}`,
          ],
          move,
          out: v.status && v.status !== 1 && !v.is_on_track,
          color: makeColor(v.vehicle_manufacturer),
          number: String(v.vehicle_number),
          athleteId: String(v.driver?.driver_id ?? ""),
        };
      });
  } else if (pick === "race" && wr.results?.length) {
    columns = ["Start", "Laps", "Led", "Pts", "Status"];
    mainLabel = "";
    rows = [...wr.results]
      .sort((a: any, b: any) => a.finishing_position - b.finishing_position)
      .map((r: any) => ({
        id: String(r.driver_id),
        pos: String(r.finishing_position),
        name: r.driver_fullname,
        sub: `#${r.car_number} · ${r.car_make ?? ""} · ${r.team_name ?? ""}`,
        main: "",
        cells: [String(r.starting_position), String(r.laps_completed), String(r.laps_led ?? 0), String(r.points_earned ?? 0), r.finishing_status ?? ""],
        move: r.starting_position - r.finishing_position,
        out: r.finishing_status && !/running/i.test(r.finishing_status),
        color: makeColor(r.car_make),
        number: String(r.car_number),
        athleteId: String(r.driver_id),
      }));
  } else {
    const run = runs.find((r) => String(r.run_id) === pick);
    columns = ["Time", "Speed"];
    mainLabel = "";
    rows = (run?.results ?? []).map((r: any) => ({
      id: String(r.driver_id),
      pos: String(r.finishing_position),
      name: r.driver_name ?? r.driver_fullname,
      sub: `#${r.car_number} · ${r.manufacturer ?? r.car_make ?? ""}`,
      color: makeColor(r.manufacturer ?? r.car_make),
      number: String(r.car_number),
      athleteId: String(r.driver_id),
      main: "",
      cells: [r.best_lap_time ? Number(r.best_lap_time).toFixed(3) : "—", r.best_lap_speed ? Number(r.best_lap_speed).toFixed(3) : "—"],
    }));
  }

  const feed: FeedItem[] = [];
  const lapNotes = notes?.laps ?? {};
  for (const lap of Object.keys(lapNotes).map(Number).sort((a, b) => b - a)) {
    for (const n of lapNotes[String(lap)] ?? []) {
      feed.push({ id: String(n.NoteID), label: lap ? `Lap ${lap}` : "Pre-race", text: n.Note, tone: n.FlagState === 2 ? "flag" : n.FlagState === 3 ? "bad" : "neutral" });
    }
  }
  if (!feed.length) {
    for (const c of [...(wr.caution_segments ?? [])].reverse()) feed.push({ id: `c${c.start_lap}`, label: `Laps ${c.start_lap}–${c.end_lap}`, text: `Caution: ${c.comment || c.reason}${c.beneficiary_car_number ? ` · Lucky dog #${c.beneficiary_car_number}` : ""}`, tone: "flag" });
  }

  for (const st of wr.stage_results ?? []) {
    const top = (st.results ?? []).slice(0, 3).map((r: any) => `#${r.car_number} ${r.driver_fullname}`).join(", ");
    if (top) feed.push({ id: `s${st.stage_number}`, label: `Stage ${st.stage_number}`, text: `Top 3: ${top}`, tone: "good" });
  }

  const info: InfoItem[] = [
    { label: "Track", value: `${race.track_name}` },
    { label: "Distance", value: `${race.scheduled_laps} laps · ${race.scheduled_distance} mi` },
    { label: "Stages", value: [race.stage_1_laps, race.stage_2_laps, race.stage_3_laps].filter(Boolean).join(" / ") || "Not available" },
  ];
  if (liveHere) {
    info.push(
      { label: "Flag", value: FLAGS[liveHere.flag_state] ?? "—" },
      { label: "Cautions", value: `${liveHere.number_of_caution_segments} (${liveHere.number_of_caution_laps} laps)` },
      { label: "Lead changes", value: `${liveHere.number_of_lead_changes} among ${liveHere.number_of_leaders}` },
    );
  } else if (wr.number_of_leaders) {
    info.push(
      { label: "Cautions", value: `${wr.number_of_cautions} (${wr.number_of_caution_laps} laps)` },
      { label: "Lead changes", value: `${wr.number_of_lead_changes} among ${wr.number_of_leaders}` },
      { label: "Avg speed", value: `${wr.average_speed} mph` },
      { label: "Margin", value: wr.margin_of_victory || "—" },
    );
  }
  if (wr.television_broadcaster) info.push({ label: "TV", value: wr.television_broadcaster });

  // Flags & cautions timeline: stage ends, cautions, reds, checkered.
  const flags: FlagEvent[] = [];
  // Stage ends are marked once the race reaches them, so the timeline (and stage alerts) follow the race.
  const lapNow = liveHere?.lap_number ?? (raceState(race, live) === "post" ? Number.MAX_SAFE_INTEGER : 0);
  const stageEnds = nascarStageEnds([race.stage_1_laps, race.stage_2_laps, race.stage_3_laps]);
  stageEnds.slice(0, -1).forEach((end, i) => {
    if (lapNow >= end) flags.push({ lap: end, kind: "stage", label: `End of Stage ${i + 1}` });
  });
  for (const c of wr.caution_segments ?? []) flags.push({ lap: c.start_lap ?? null, kind: /red/i.test(c.flag_state ?? c.comment ?? "") ? "red" : "yellow", label: `Caution L${c.start_lap}–${c.end_lap}${c.reason ? ` · ${c.reason}` : c.comment ? ` · ${c.comment}` : ""}` });
  if (!wr.caution_segments?.length) {
    for (const lap of Object.keys(lapNotes).map(Number)) {
      for (const n of lapNotes[String(lap)] ?? []) {
        if (n.FlagState === 2 && /caution/i.test(n.Note)) flags.push({ lap, kind: "yellow", label: n.Note.slice(0, 80) });
        if (n.FlagState === 3) flags.push({ lap, kind: "red", label: n.Note.slice(0, 80) });
      }
    }
  }
  const raceDone = raceState(race, live) === "post";
  if (raceDone) flags.push({ lap: wr.actual_laps ?? race.scheduled_laps, kind: "checkered", label: "Checkered flag" });
  flags.sort((a, b) => (a.lap ?? 0) - (b.lap ?? 0));
  const flagNow: FlagEvent["kind"] | undefined = liveHere ? ({ 1: "green", 2: "yellow", 3: "red", 5: "checkered" } as Record<number, FlagEvent["kind"]>)[liveHere.flag_state] : undefined;

  // Lap-by-lap running order chart (top 10 now) + leaders.
  const lapTimes = pick === "race" ? await cached(`nascar:laps:${raceId}`, liveForPick ? 15_000 : 10 * 60_000, () => json<any>(`${NASCAR}/cacher/${year}/${series}/${raceId}/lap-times.json`)) : null;
  const top10 = rows.slice(0, 10);
  const series10: ChartSeries[] = [];
  let fastest: { name: string; t: number; lap: number } | null = null;
  for (const d of lapTimes?.laps ?? []) {
    for (const l of d.Laps ?? []) if (l.LapTime && (!fastest || l.LapTime < fastest.t)) fastest = { name: String(d.FullName).replace(/\s*\(.*?\)|[#*]/g, "").trim(), t: l.LapTime, lap: l.Lap };
    const row = top10.find((r) => r.athleteId === String(d.NASCARDriverID) || r.number === String(d.Number));
    if (row) series10.push({ id: row.id, name: `#${d.Number} ${String(d.FullName).replace(/\s*\(.*?\)|[#*]/g, "").trim().split(" ").slice(-1)[0]}`, color: row.color ?? "#888", points: (d.Laps ?? []).filter((l: any) => l.Lap > 0).map((l: any) => num(l.RunningPos)) });
  }
  const leaders: Array<{ label: string; name: string; value: string }> = [];
  const ledIdx = columns.indexOf("Led");
  if (ledIdx >= 0) {
    const most = [...rows].sort((a, b) => Number(b.cells[ledIdx]) - Number(a.cells[ledIdx]))[0];
    if (most && Number(most.cells[ledIdx]) > 0) leaders.push({ label: "Most laps led", name: most.name, value: most.cells[ledIdx]! });
  }
  const gainer = [...rows].sort((a, b) => (b.move ?? 0) - (a.move ?? 0))[0];
  if (gainer?.move && gainer.move > 0) leaders.push({ label: "Most spots gained", name: gainer.name, value: `+${gainer.move}` });
  if (fastest) leaders.push({ label: "Fastest lap", name: fastest.name, value: `${fastest.t.toFixed(3)}s · L${fastest.lap}` });
  if (wr.margin_of_victory && raceDone) leaders.push({ label: "Margin of victory", name: rows[0]?.name ?? "", value: `${wr.margin_of_victory}s` });

  // Points impact while the race is live: season points + stage points banked today + finish points now.
  if (liveForPick && pick === "race") {
    const pts = await cached(`nascar:pts:${series}`, 10 * 60_000, () => json<any[]>(`${NASCAR}/cacher/${year}/${series}/racinginsights-points-feed.json`));
    if (pts?.length) {
      const banked = nascarStagePoints(
        (wr.stage_results ?? []).map((st: any) => ((st.results ?? []) as any[]).map((r) => ({ id: String(r.driver_id ?? ""), pos: Number(r.finishing_position ?? r.position ?? 0) || 0 }))),
      );
      const proj = projectStandings(
        pts.map((p) => ({ id: String(p.driver_id), points: (Number(p.points) || 0) + (banked.get(String(p.driver_id)) ?? 0) })),
        rows.map((r) => ({ id: r.athleteId ?? "", pos: Number(r.pos) })),
        nascarFinishPoints,
      );
      for (const r of rows) {
        const p = proj.get(r.athleteId ?? "");
        const stage = banked.get(r.athleteId ?? "") ?? 0;
        if (p && pts.some((x) => String(x.driver_id) === r.athleteId)) r.proj = { ...p, earned: p.earned + stage };
      }
    }
  }

  const pastWinners = await nascarPastWinners(series, race.track_id, race.race_name, year);
  const nextSession = sessions.find((x) => x.state === "pre" && x.start && Date.parse(x.start) > Date.now());
  const venueFacts: InfoItem[] = [
    { label: "Laps", value: String(race.scheduled_laps) },
    { label: "Distance", value: `${race.scheduled_distance} mi` },
    ...(race.stage_1_laps ? [{ label: "Stages", value: [race.stage_1_laps, race.stage_2_laps, race.stage_3_laps].filter(Boolean).join(" / ") }] : []),
    ...(race.number_of_cars_in_field || rows.length ? [{ label: "Field", value: String(race.number_of_cars_in_field || rows.length) }] : []),
  ];

  return {
    statusLine: liveHere
      ? [
          `Lap ${liveHere.lap_number}${liveHere.laps_in_race < 900 ? ` / ${liveHere.laps_in_race}` : ""}`,
          liveHere.laps_in_race < 900 && liveHere.laps_in_race > race.scheduled_laps ? "Overtime" : nascarStageCountdown(stageEnds, liveHere.lap_number),
        ].filter(Boolean).join(" · ")
      : raceDone ? `${wr.actual_laps ?? race.scheduled_laps} laps` : "",
    ...(flagNow ? { flagNow } : {}),
    ...(nextSession ? { countdownTo: nextSession.start } : {}),
    venueFacts,
    weather: await weatherAt(placeGuesses(race.track_name)),
    flags,
    ...(series10.length ? { chart: { title: "Running order by lap · top 10", invert: true, xLabel: "Lap", series: series10 } } : {}),
    leaders,
    pastWinners,
    sport: "nascar",
    id: raceId,
    name: race.race_name,
    venue: race.track_name,
    state: raceState(race, live),
    detail: liveHere ? `${liveHere.run_name} · Lap ${liveHere.lap_number}${liveHere.laps_in_race < 900 ? ` of ${liveHere.laps_in_race}` : ""}` : "",
    sessions,
    session: pick,
    columns,
    mainLabel,
    rows,
    feed: feed.slice(0, 80),
    info,
    updatedAt: new Date().toISOString(),
  };
}

function shortRun(name: string) {
  if (/qualifying/i.test(name)) return /round 2/i.test(name) ? "Qual R2" : /round 1/i.test(name) ? "Qual R1" : "Qualifying";
  if (/practice/i.test(name)) return name.match(/practice\s*\d?/i)?.[0] ?? "Practice";
  return name.slice(0, 14);
}

async function nascarPastWinners(series: number, trackId: number, raceName: string, year: number) {
  return cached(`nascar:past:${series}:${trackId}:${raceName}`, 12 * 3_600_000, async () => {
    const out: Array<{ year: string; name: string; note?: string }> = [];
    for (const y of [year - 1, year - 2, year - 3]) {
      const list = await cached(`nascar:list:${y}`, 12 * 3_600_000, () => json<Record<string, any[]>>(`${NASCAR}/cacher/${y}/race_list_basic.json`));
      const same = (list?.[`series_${series}`] ?? []).filter((r) => r.track_id === trackId && r.winner_driver_id);
      const r = same.find((x) => x.race_name === raceName) ?? same[same.length - 1];
      if (!r) continue;
      const wk = await json<any>(`${NASCAR}/cacher/${y}/${series}/${r.race_id}/weekend-feed.json`);
      const win = (wk?.weekend_race?.[0]?.results ?? []).find((x: any) => x.finishing_position === 1);
      if (win) out.push({ year: String(y), name: win.driver_fullname, note: `#${win.car_number} · ${win.team_name ?? win.car_make ?? ""}` });
    }
    return out;
  });
}

async function nascarStandings(competition: string): Promise<EventStandings> {
  const series = NASCAR_SERIES[competition] ?? 1;
  const { year } = await nascarSeasons(series);
  const rows = await cached(`nascar:pts:${series}`, 10 * 60_000, () => json<any[]>(`${NASCAR}/cacher/${year}/${series}/racinginsights-points-feed.json`));
  return {
    title: "Driver points",
    columns: ["Pts", "Back", "Wins", "Top 5", "Top 10"],
    rows: (rows ?? []).map((r) => ({
      pos: String(r.position),
      name: r.driver_name,
      sub: `#${r.car_no} · ${r.manufacturer ?? ""}`,
      cells: [String(r.points), r.delta_leader ? String(r.delta_leader) : "—", String(r.wins), String(r.top_5), String(r.top_10)],
    })),
    ...(rows?.length ? {} : { note: "Points standings are not available right now." }),
  };
}

// ───────────────────────── F1 ─────────────────────────

const OPENF1 = "https://api.openf1.org/v1";

async function f1Board(): Promise<EventCard[]> {
  const year = easternYear();
  const sb = await cached(`f1:sb`, 30_000, () => json<any>(`${ESPN}/racing/f1/scoreboard`));
  const cal: any[] = sb?.leagues?.[0]?.calendar ?? [];
  const current = sb?.events?.[0];
  const season = (y: number) => cached(`f1:meetings:${y}`, 30 * 60_000, () => json<any[]>(`${OPENF1}/meetings?year=${y}`));
  let meetings = await season(year);
  // Until the new season's first weekend the finished one stays, with the new calendar after it.
  if (keepFinished((meetings ?? []).filter((m) => !/testing/i.test(m.meeting_name ?? "")).map((m) => m.date_start))) {
    const last = await season(year - 1);
    if (last?.length) meetings = [...last, ...(meetings ?? [])];
  }
  const out: EventCard[] = [];
  for (const m of meetings ?? []) {
    if (/testing/i.test(m.meeting_name ?? "")) continue;
    const start = m.date_start ?? "";
    const end = m.date_end ?? start;
    const isCurrent = current && Math.abs(Date.parse(current.date) - Date.parse(start)) < 4 * 86_400_000;
    const state: EventState = isCurrent ? espnState(current.status) === "post" ? "post" : Date.now() >= Date.parse(start) ? "in" : "pre" : Date.parse(end) < Date.now() ? "post" : "pre";
    out.push({
      id: String(m.meeting_key),
      name: m.meeting_official_name?.replace(/^FORMULA 1\s*/i, "") || m.meeting_name,
      venue: `${m.circuit_short_name} · ${m.country_name}`,
      start,
      end,
      state,
      detail: isCurrent ? (current.competitions ?? []).map((c: any) => `${c.type?.abbreviation} ${espnState(c.status) === "post" ? "✓" : ""}`).join(" · ") : state === "post" ? "Final" : "",
      headline: "",
    });
  }
  if (!out.length) {
    // OpenF1 locks its data to paid keys while a session is live — fall back to ESPN's calendar.
    for (const c of cal) {
      const eid = c.event?.$ref?.match(/events\/(\d+)/)?.[1];
      const isCur = current && String(current.id) === eid;
      const now = Date.now();
      const st: EventState = now < Date.parse(c.startDate) ? "pre" : now > Date.parse(c.endDate) && !(isCur && (current.competitions ?? []).some((x: any) => espnState(x.status) !== "post")) ? "post" : isCur || now <= Date.parse(c.endDate) ? "in" : "post";
      if (eid) { out.push({ id: `espn-${eid}`, name: c.label, venue: isCur ? current.circuit?.fullName ?? "" : "", start: c.startDate, end: c.endDate, state: st, detail: st === "post" ? "Final" : "", headline: "" }); continue; }
      out.push({ id: c.id ?? c.label, name: c.label, venue: "", start: c.startDate, state: Date.parse(c.endDate) < Date.now() ? "post" : "pre", detail: "", headline: "" });
    }
  }
  return out;
}

/** ESPN-only F1 page: sessions and classified order. Used while OpenF1 is locked. */
async function espnF1Detail(eventId: string | null, session: string): Promise<EventDetail | null> {
  const sb = await cached(`f1:sb`, 30_000, () => json<any>(`${ESPN}/racing/f1/scoreboard`));
  let ev = (sb?.events ?? []).find((e: any) => !eventId || String(e.id) === eventId);
  if (!ev && eventId) {
    const c = (sb?.leagues?.[0]?.calendar ?? []).find((x: any) => x.event?.$ref?.includes(`events/${eventId}`));
    if (c) {
      const ymd = (t: string) => new Date(Date.parse(t)).toISOString().slice(0, 10).replace(/-/g, "");
      const d = `${ymd(c.startDate)}-${ymd(c.endDate)}`;
      const other = await cached(`f1:sb:${d}`, 10 * 60_000, () => json<any>(`${ESPN}/racing/f1/scoreboard?dates=${d}`));
      ev = (other?.events ?? []).find((e: any) => String(e.id) === eventId);
    }
  }
  if (!ev) return null;
  const comps: any[] = ev.competitions ?? [];
  const list = comps.map((c, i) => ({ id: String(c.id ?? i), label: c.type?.abbreviation ?? `S${i + 1}`, state: espnState(c.status), start: c.date }));
  const chosen = list.find((s) => s.id === session) ?? list.find((s) => s.state === "in") ?? [...list].reverse().find((s) => s.state === "post") ?? list[0];
  const comp = comps.find((c, i) => String(c.id ?? i) === chosen?.id);
  // ESPN carries the running order live; gap, laps and status ride along when published.
  const espnStat = (x: any, re: RegExp) => ((x.statistics ?? []) as any[]).find((st) => re.test(`${st.name ?? ""} ${st.abbreviation ?? ""}`))?.displayValue ?? "";
  const rows: FieldRow[] = [...(comp?.competitors ?? [])].sort((a: any, b: any) => (a.order ?? 99) - (b.order ?? 99)).map((x: any, i: number) => {
    const gap = String(x.behindTime ?? x.behind ?? espnStat(x, /behind|gap/i) ?? "").trim();
    const laps = String(x.laps ?? espnStat(x, /^laps|lapsCompleted/i) ?? "").trim();
    const status = String(x.status?.type?.description ?? x.status?.displayValue ?? "").trim();
    const team = x.vehicle?.manufacturer ?? x.team?.displayName ?? "";
    return {
      id: String(x.id),
      pos: String(x.order ?? i + 1),
      name: x.athlete?.displayName ?? "",
      ...(x.athlete?.flag?.href ? { flag: x.athlete.flag.href } : {}),
      ...(x.athlete?.headshot?.href ? { headshot: x.athlete.headshot.href } : {}),
      ...(team ? { sub: team } : {}),
      main: i === 0 && gap === "" ? "Leader" : gap,
      cells: [laps || "—", /finish|running|^$/i.test(status) ? "" : status],
      out: /dnf|retired|accident|dsq|dns/i.test(status),
      athleteId: String(x.id),
    };
  });
  const nextSession = list.find((x) => x.state === "pre");
  const live = chosen?.state === "in";
  return {
    sport: "f1", id: `espn-${ev.id}`, name: ev.name, venue: ev.circuit?.fullName ?? "",
    state: list.some((s) => s.state === "in") ? "in" : list.every((s) => s.state === "post") ? "post" : "pre",
    detail: chosen ? `${chosen.label}${live ? " · Live" : ""}` : "",
    statusLine: live ? "Live" : chosen?.state === "post" ? `${chosen.label} · Final` : "",
    ...(nextSession ? { countdownTo: nextSession.start } : {}),
    venueFacts: [{ label: "Circuit", value: ev.circuit?.fullName ?? "" }, ...(ev.circuit?.address?.city ? [{ label: "Location", value: `${ev.circuit.address.city}, ${ev.circuit.address.country ?? ""}` }] : [])].filter((x) => x.value),
    weather: ev.circuit?.address?.city ? await weatherAt([ev.circuit.address.city, ev.circuit.address.country ?? ""]) : null,
    sessions: list, session: chosen?.id ?? "",
    columns: rows.some((r) => r.cells[0] !== "—" || r.cells[1]) ? ["Laps", "Status"] : [],
    mainLabel: rows.some((r) => r.main && r.main !== "Leader") ? "Gap" : "",
    rows: rows.some((r) => r.cells[0] !== "—" || r.cells[1]) ? rows : rows.map((r) => ({ ...r, cells: [] })),
    feed: [],
    info: [{ label: "Timing", value: live ? "Running order from ESPN; detailed timing returns after the session" : "From ESPN" }],
    updatedAt: new Date().toISOString(),
    ...(rows.length ? {} : { note: chosen?.state === "pre" ? "Results appear once the session runs." : "Results not available for this session." }),
  };
}

async function f1Detail(meetingKey: string, session: string): Promise<EventDetail | null> {
  if (meetingKey.startsWith("espn-")) return espnF1Detail(meetingKey.slice(5), session);
  const [meetingList, sessions] = await Promise.all([
    cached(`f1:m:${meetingKey}`, 30 * 60_000, () => json<any[]>(`${OPENF1}/meetings?meeting_key=${meetingKey}`)),
    cached(`f1:s:${meetingKey}`, 5 * 60_000, () => json<any[]>(`${OPENF1}/sessions?meeting_key=${meetingKey}`)),
  ]);
  const meeting = meetingList?.[0];
  if (!meeting || !sessions?.length) return espnF1Detail(null, "");
  const now = Date.now();
  const list = (sessions ?? []).map((s) => ({
    id: String(s.session_key),
    label: s.session_name.replace("Practice ", "FP").replace("Qualifying", "Quali").replace("Sprint Qualifying", "SQ"),
    state: (s.is_cancelled ? "post" : now < Date.parse(s.date_start) ? "pre" : now > Date.parse(s.date_end) + 30 * 60_000 ? "post" : "in") as EventState,
    start: s.date_start,
    raw: s,
  }));
  const chosen = list.find((s) => s.id === session) ?? list.find((s) => s.state === "in") ?? [...list].reverse().find((s) => s.state === "post" && !s.raw.is_cancelled) ?? list[0];
  const key = chosen?.id ?? "";
  const live = chosen?.state === "in";
  const ttl = live ? 4_000 : 5 * 60_000;
  const [drivers, result, stints, pits, control, weather, positions, intervals, laps] = key
    ? await Promise.all([
        cached(`f1:d:${key}`, 30 * 60_000, () => json<any[]>(`${OPENF1}/drivers?session_key=${key}`)),
        cached(`f1:r:${key}`, ttl, () => json<any[]>(`${OPENF1}/session_result?session_key=${key}`)),
        cached(`f1:st:${key}`, ttl, () => json<any[]>(`${OPENF1}/stints?session_key=${key}`)),
        cached(`f1:p:${key}`, ttl, () => json<any[]>(`${OPENF1}/pit?session_key=${key}`)),
        cached(`f1:rc:${key}`, ttl, () => json<any[]>(`${OPENF1}/race_control?session_key=${key}`)),
        cached(`f1:w:${key}`, 60_000, () => json<any[]>(`${OPENF1}/weather?session_key=${key}`)),
        live ? cached(`f1:pos:${key}`, ttl, () => json<any[]>(`${OPENF1}/position?session_key=${key}`)) : Promise.resolve(null),
        live ? cached(`f1:int:${key}`, ttl, () => json<any[]>(`${OPENF1}/intervals?session_key=${key}`)) : Promise.resolve(null),
        cached(`f1:l:${key}`, ttl, () => json<any[]>(`${OPENF1}/laps?session_key=${key}`)),
      ])
    : [null, null, null, null, null, null, null, null, null];
  const byNum = new Map<number, any>((drivers ?? []).map((d) => [d.driver_number, d]));
  const lastBy = <T extends { driver_number: number }>(arr: T[] | null) => {
    const m = new Map<number, T>();
    for (const x of arr ?? []) m.set(x.driver_number, x);
    return m;
  };
  const stintBy = lastBy(stints);
  const pitCount = new Map<number, number>();
  for (const p of pits ?? []) pitCount.set(p.driver_number, (pitCount.get(p.driver_number) ?? 0) + 1);
  const bestLap = new Map<number, number>();
  let fastest: { n: number; t: number; lap: number } | null = null;
  for (const l of laps ?? []) {
    const t = num(l.lap_duration);
    if (t == null) continue;
    if (!bestLap.has(l.driver_number) || t < bestLap.get(l.driver_number)!) bestLap.set(l.driver_number, t);
    if (!fastest || t < fastest.t) fastest = { n: l.driver_number, t, lap: l.lap_number };
  }
  const isRace = /race|sprint$/i.test(chosen?.raw?.session_type ?? "") || /^(Race|Sprint)$/i.test(chosen?.raw?.session_name ?? "");
  const fmtGap = (g: unknown): string => (Array.isArray(g) ? fmtGap(g[g.length - 1]) : typeof g === "number" ? (g === 0 ? "Leader" : `+${g.toFixed(3)}`) : typeof g === "string" ? g : "—");
  const lapTime = (t?: number | null) => (t == null ? "—" : `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, "0")}`);
  const tyre = (n: number) => {
    const s: any = stintBy.get(n);
    if (!s?.compound) return "—";
    const lapsOn = (s.lap_end ?? s.lap_start ?? 0) - (s.lap_start ?? 0) + (s.tyre_age_at_start ?? 0);
    return `${s.compound[0]} ${lapsOn}`;
  };

  const isQuali = /qualifying|shootout/i.test(`${chosen?.raw?.session_type ?? ""} ${chosen?.raw?.session_name ?? ""}`);
  let order: Array<{ n: number; pos: number; gap: string; int: string; status: string; laps: number | null; q: string }> = [];
  if (result?.length) {
    order = result.map((r) => ({
      n: r.driver_number,
      pos: r.position ?? 99,
      gap: r.dnf ? "DNF" : r.dns ? "DNS" : r.dsq ? "DSQ" : fmtGap(r.gap_to_leader),
      int: "",
      status: r.dnf ? "DNF" : r.dns ? "DNS" : r.dsq ? "DSQ" : "",
      laps: r.number_of_laps ?? null,
      q: qualiStage(r.duration),
    }));
  } else if (positions?.length) {
    const pos = lastBy(positions);
    const ints = lastBy(intervals);
    order = [...pos.values()].map((p: any) => {
      const iv = ints.get(p.driver_number) as any;
      return { n: p.driver_number, pos: p.position, gap: fmtGap(iv?.gap_to_leader ?? null), int: iv?.interval == null ? "" : fmtGap(iv.interval), status: "", laps: null, q: "" };
    });
  }
  order.sort((a, b) => a.pos - b.pos);
  // Interval to the car ahead: from the live feed, else from the gaps to the leader.
  order.forEach((o, i) => {
    if (o.int || i === 0) return;
    const g = Number(o.gap.replace("+", ""));
    const ahead = Number(order[i - 1]!.gap.replace("+", ""));
    if (Number.isFinite(g) && (order[i - 1]!.gap === "Leader" || Number.isFinite(ahead))) o.int = `+${(g - (order[i - 1]!.gap === "Leader" ? 0 : ahead)).toFixed(3)}`;
  });
  const rows: FieldRow[] = order.map((o) => {
    const d = byNum.get(o.n);
    return {
      id: String(o.n),
      pos: o.pos >= 99 ? "—" : String(o.pos),
      name: d?.full_name ? titleCase(d.full_name) : `#${o.n}`,
      ...(d?.headshot_url ? { headshot: d.headshot_url } : {}),
      sub: `#${o.n} · ${d?.team_name ?? ""}`,
      main: o.gap,
      cells: isQuali
        ? [o.q || "—", lapTime(bestLap.get(o.n)), tyre(o.n), o.laps != null ? String(o.laps) : "—"]
        : [isRace ? o.int || (o.pos === 1 ? "—" : "") : "", o.laps != null ? String(o.laps) : "—", lapTime(bestLap.get(o.n)), tyre(o.n), String(pitCount.get(o.n) ?? 0)].filter((_, j) => isRace || j > 0),
      out: Boolean(o.status),
      ...(d?.team_colour ? { color: `#${d.team_colour}` } : {}),
      number: String(o.n),
      athleteId: String(o.n),
    };
  });

  const feed: FeedItem[] = [...(control ?? [])].reverse().slice(0, 80).map((c, i) => ({
    id: `${c.date}-${i}`,
    label: c.lap_number ? `Lap ${c.lap_number}` : new Date(c.date).toISOString().slice(11, 16),
    text: c.message,
    tone: /RED/.test(c.flag ?? "") ? "bad" : /YELLOW|SAFETY CAR|VSC/.test(`${c.flag} ${c.category} ${c.message}`) ? "flag" : /GREEN|CLEAR/.test(c.flag ?? "") ? "good" : "neutral",
    at: c.date,
  }));
  for (const p of [...(pits ?? [])].reverse().slice(0, 20)) {
    const d = byNum.get(p.driver_number);
    feed.push({ id: `pit-${p.driver_number}-${p.lap_number}`, label: `Lap ${p.lap_number}`, text: `Pit stop: ${d?.name_acronym ?? `#${p.driver_number}`}${p.pit_duration ? ` · ${Number(p.pit_duration).toFixed(1)}s in lane` : ""}`, tone: "neutral", at: p.date });
  }
  feed.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));

  const w = weather?.[weather.length - 1];
  const info: InfoItem[] = [
    { label: "Circuit", value: `${meeting.circuit_short_name}, ${meeting.country_name}` },
    { label: "Session", value: chosen?.raw?.session_name ?? "—" },
  ];
  if (fastest) info.push({ label: "Fastest lap", value: `${byNum.get(fastest.n)?.name_acronym ?? fastest.n} ${lapTime(fastest.t)} (L${fastest.lap})` });
  if (w) info.push({ label: "Weather", value: `Air ${w.air_temperature}°C · Track ${w.track_temperature}°C · ${w.rainfall ? "Rain" : "Dry"} · Wind ${w.wind_speed} m/s` });

  // Flags timeline from race control.
  const flags: FlagEvent[] = [];
  for (const c of control ?? []) {
    const txt = `${c.flag ?? ""} ${c.category ?? ""} ${c.message ?? ""}`.toUpperCase();
    const kind: FlagEvent["kind"] | null = /RED/.test(c.flag ?? "") ? "red" : /VIRTUAL SAFETY CAR DEPLOYED|VSC DEPLOYED/.test(txt) ? "vsc" : /SAFETY CAR DEPLOYED/.test(txt) ? "sc" : /CHEQUERED/.test(txt) ? "checkered" : c.flag === "GREEN" && c.scope === "Track" ? "green" : c.flag === "DOUBLE YELLOW" ? "yellow" : null;
    if (kind) flags.push({ lap: c.lap_number ?? null, kind, label: String(c.message ?? "").slice(0, 90) });
  }
  const lastFlag = flags.filter((f) => f.kind !== "checkered").slice(-1)[0];
  const flagNow: FlagEvent["kind"] | undefined = live ? (lastFlag?.kind === "sc" || lastFlag?.kind === "vsc" || lastFlag?.kind === "red" ? lastFlag.kind : "green") : undefined;

  // Positions by lap from cumulative lap times (race/sprint only).
  let chart: EventDetail["chart"];
  if (isRace && laps?.length) {
    const byDriver = new Map<number, number[]>();
    for (const l of laps) {
      const t = num(l.lap_duration);
      if (t == null) continue;
      const arr = byDriver.get(l.driver_number) ?? [];
      arr[l.lap_number - 1] = t;
      byDriver.set(l.driver_number, arr);
    }
    const maxLap = Math.max(0, ...[...byDriver.values()].map((a) => a.length));
    const cum = new Map<number, number[]>();
    for (const [n, arr] of byDriver) {
      let sum = 0;
      const out: number[] = [];
      for (let i = 0; i < maxLap; i += 1) {
        if (arr[i] == null) break;
        sum += arr[i]!;
        out.push(sum);
      }
      cum.set(n, out);
    }
    const posAt = new Map<number, Array<number | null>>();
    for (let i = 1; i < maxLap; i += 1) {
      const ranked = [...cum.entries()].filter(([, c]) => c[i] != null).sort((a, b) => a[1][i]! - b[1][i]!);
      ranked.forEach(([n], j) => {
        const arr = posAt.get(n) ?? [];
        arr[i - 1] = j + 1;
        posAt.set(n, arr);
      });
    }
    const series: ChartSeries[] = rows.slice(0, 10).map((r) => ({ id: r.id, name: byNum.get(Number(r.id))?.name_acronym ?? r.name, color: r.color ?? "#888", points: Array.from({ length: Math.max(0, maxLap - 1) }, (_, i) => posAt.get(Number(r.id))?.[i] ?? null) }));
    if (series.some((x) => x.points.some((p) => p != null))) chart = { title: "Positions by lap · top 10", invert: true, xLabel: "Lap", series };
  }

  const leaders: Array<{ label: string; name: string; value: string }> = [];
  if (fastest) leaders.push({ label: "Fastest lap", name: titleCase(byNum.get(fastest.n)?.full_name ?? `#${fastest.n}`), value: `${lapTime(fastest.t)} · L${fastest.lap}` });
  const quickPit = [...(pits ?? [])].filter((p) => num(p.stop_duration ?? p.pit_duration) != null).sort((a, b) => num(a.stop_duration ?? a.pit_duration)! - num(b.stop_duration ?? b.pit_duration)!)[0];
  if (quickPit) leaders.push({ label: quickPit.stop_duration ? "Fastest stop" : "Quickest pit lane", name: titleCase(byNum.get(quickPit.driver_number)?.full_name ?? `#${quickPit.driver_number}`), value: `${Number(quickPit.stop_duration ?? quickPit.pit_duration).toFixed(1)}s` });
  let longest: { n: number; laps: number; c: string } | null = null;
  for (const st of stints ?? []) {
    const l = (st.lap_end ?? 0) - (st.lap_start ?? 0) + 1;
    if (st.lap_end && (!longest || l > longest.laps)) longest = { n: st.driver_number, laps: l, c: st.compound ?? "" };
  }
  if (longest && isRace) leaders.push({ label: "Longest stint", name: titleCase(byNum.get(longest.n)?.full_name ?? `#${longest.n}`), value: `${longest.laps} laps · ${longest.c.toLowerCase()}` });

  // Championship impact while a race/sprint is live.
  if (live && isRace) {
    const ds = await cached("f1:ds", 30 * 60_000, () => json<any>("https://api.jolpi.ca/ergast/f1/current/driverStandings.json"));
    const list2 = ds?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings ?? [];
    if (list2.length) {
      const sprint = /sprint/i.test(chosen?.raw?.session_name ?? "");
      const proj = projectStandings(list2.map((d: any) => ({ id: String(d.Driver.permanentNumber), points: Number(d.points) || 0 })), rows.map((r) => ({ id: r.id, pos: Number(r.pos) })), (p) => f1Points(p, sprint));
      for (const r of rows) {
        const p = proj.get(r.id);
        if (p) r.proj = p;
      }
    }
  }

  const pastWinners = await f1PastWinners(meeting.country_name, meeting.location);
  const nextSession = list.find((x) => x.state === "pre");
  const venueFacts: InfoItem[] = [
    { label: "Circuit", value: meeting.circuit_short_name },
    { label: "Location", value: `${meeting.location}, ${meeting.country_name}` },
    ...(chosen ? [{ label: "Session", value: chosen.raw.session_name }] : []),
  ];

  return {
    statusLine: live ? (laps?.length ? `Lap ${Math.max(...laps.map((l) => l.lap_number ?? 0))}` : "Live") : chosen?.state === "post" ? `${chosen.raw.session_name} · Final` : "",
    ...(flagNow ? { flagNow } : {}),
    ...(nextSession ? { countdownTo: nextSession.start } : {}),
    venueFacts,
    weather: await weatherAt([meeting.location, meeting.country_name]),
    flags,
    ...(chart ? { chart } : {}),
    leaders,
    pastWinners,
    sport: "f1",
    id: meetingKey,
    name: meeting.meeting_official_name?.replace(/^FORMULA 1\s*/i, "") || meeting.meeting_name,
    venue: `${meeting.circuit_short_name} · ${meeting.location}`,
    state: list.some((s) => s.state === "in") ? "in" : list.every((s) => s.state === "post") ? "post" : "pre",
    detail: chosen ? `${chosen.raw.session_name}${live ? " · Live" : ""}` : "",
    sessions: list.map(({ raw: _raw, ...s }) => s),
    session: key,
    columns: isQuali ? ["Out in", "Best", "Tyre", "Laps"] : isRace ? ["Int", "Laps", "Best", "Tyre", "Pits"] : ["Laps", "Best", "Tyre", "Pits"],
    mainLabel: isRace ? "Gap" : "Gap",
    rows,
    feed,
    info,
    updatedAt: new Date().toISOString(),
    ...(rows.length ? {} : { note: chosen?.state === "pre" ? "Timing appears once the session starts." : "Timing not available for this session." }),
  };
}

/** Qualifying knockout stage from session_result.duration ([q1, q2, q3] lap times). */
function qualiStage(duration: unknown): string {
  if (!Array.isArray(duration)) return "";
  const ran = duration.filter((t) => t != null).length;
  return ran >= 3 ? "Q3" : ran === 2 ? "Q2" : ran === 1 ? "Q1" : "";
}

function titleCase(s: string) {
  return s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

async function f1PastWinners(country: string, locality: string) {
  const year = new Date().getUTCFullYear();
  const out: Array<{ year: string; name: string; note?: string }> = [];
  for (const y of [year - 1, year - 2, year - 3]) {
    const d = await cached(`f1:win:${y}`, 24 * 3_600_000, () => json<any>(`https://api.jolpi.ca/ergast/f1/${y}/results/1.json?limit=40`));
    const races: any[] = d?.MRData?.RaceTable?.Races ?? [];
    const byCountry = races.filter((r) => r.Circuit?.Location?.country === country);
    const race = races.find((r) => r.Circuit?.Location?.locality === locality) ?? (byCountry.length === 1 ? byCountry[0] : undefined);
    const w = race?.Results?.[0];
    if (w) out.push({ year: String(y), name: `${w.Driver.givenName} ${w.Driver.familyName}`, note: w.Constructor?.name });
  }
  return out;
}

async function f1Standings(): Promise<EventStandings> {
  const [d, c] = await Promise.all([
    cached("f1:ds", 30 * 60_000, () => json<any>("https://api.jolpi.ca/ergast/f1/current/driverStandings.json")),
    cached("f1:cs", 30 * 60_000, () => json<any>("https://api.jolpi.ca/ergast/f1/current/constructorStandings.json")),
  ]);
  let dl = d?.MRData?.StandingsTable?.StandingsLists?.[0];
  let cl = c?.MRData?.StandingsTable?.StandingsLists?.[0];
  if (!dl && offSeason()) {
    // "current" has moved to a season with no race yet: the finished table stays.
    const last = easternYear() - 1;
    const [ld, lc] = await Promise.all([
      cached(`f1:ds:${last}`, 24 * 3_600_000, () => json<any>(`https://api.jolpi.ca/ergast/f1/${last}/driverStandings.json`)),
      cached(`f1:cs:${last}`, 24 * 3_600_000, () => json<any>(`https://api.jolpi.ca/ergast/f1/${last}/constructorStandings.json`)),
    ]);
    dl = ld?.MRData?.StandingsTable?.StandingsLists?.[0];
    cl = lc?.MRData?.StandingsTable?.StandingsLists?.[0];
  }
  return {
    title: `Drivers${dl ? ` · after round ${dl.round}` : ""}`,
    columns: ["Pts", "Wins"],
    rows: (dl?.DriverStandings ?? []).map((r: any) => ({ pos: r.position ?? r.positionText, name: `${r.Driver.givenName} ${r.Driver.familyName}`, sub: r.Constructors?.[0]?.name, cells: [r.points, r.wins] })),
    extra: {
      title: "Constructors",
      columns: ["Pts", "Wins"],
      rows: (cl?.ConstructorStandings ?? []).map((r: any) => ({ pos: r.position ?? r.positionText, name: r.Constructor.name, cells: [r.points, r.wins] })),
    },
    ...(dl ? {} : { note: "Standings are not available right now." }),
  };
}

// ───────────────────────── Golf ─────────────────────────

const golfLeague = (competition: string) => (competition === "lpga" ? "lpga" : "pga");

async function golfBoard(competition: string): Promise<EventCard[]> {
  const league = golfLeague(competition);
  const sb = await cached(`golf:sb:${league}`, 20_000, () => json<any>(`${ESPN}/golf/${league}/scoreboard`));
  const cal: any[] = sb?.leagues?.[0]?.calendar ?? [];
  const current = new Map<string, any>((sb?.events ?? []).map((e: any) => [String(e.id), e]));
  const cards: EventCard[] = cal.map((c) => {
    const id = String(c.id ?? c.event?.$ref?.match(/events\/(\d+)/)?.[1] ?? "");
    const ev = current.get(id);
    const comp = ev?.competitions?.[0];
    const leader = comp?.competitors?.[0];
    const state: EventState = ev ? espnState(comp?.status ?? ev.status) : Date.parse(c.endDate) < Date.now() ? "post" : "pre";
    return {
      id,
      name: c.label,
      venue: "",
      start: c.startDate,
      end: c.endDate,
      state,
      detail: ev ? comp?.status?.type?.shortDetail ?? "" : state === "post" ? "Final" : "",
      headline: leader ? `${state === "post" ? "Winner" : "Leader"}: ${leader.athlete?.displayName} ${leader.score}` : "",
    };
  });
  return cards.filter((c) => c.id);
}

async function golfDetail(competition: string, eventId: string): Promise<EventDetail | null> {
  const league = golfLeague(competition);
  // The leaderboard host sometimes refuses server requests; the scoreboard host has the same field.
  const lb = await cached(`golf:lb:${league}:${eventId}`, 8_000, async () =>
    (await json<any>(`https://site.web.api.espn.com/apis/site/v2/sports/golf/leaderboard?league=${league}&event=${eventId}`)) ??
    (await json<any>(`${ESPN}/golf/${league}/scoreboard?event=${eventId}`)));
  const ev = lb?.events?.[0];
  if (!ev) return null;
  const comp = ev.competitions?.[0];
  const course = ev.courses?.find((c: any) => c.host) ?? ev.courses?.[0];
  const pars: number[] = (course?.holes ?? []).map((h: any) => h.shotsToPar);
  const state = espnState(comp?.status ?? ev.status);
  const round = comp?.status?.period ?? 1;
  let cutLine: string | undefined;
  const rows: FieldRow[] = [...(comp?.competitors ?? [])].sort((a: any, b: any) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)).map((x: any) => {
    const st = x.status ?? {};
    const rounds = (x.linescores ?? []).map((r: any) => ({
      round: r.period,
      total: r.displayValue ?? (r.value != null ? String(r.value) : ""),
      holes: (r.linescores ?? []).map((h: any) => ({ hole: h.period, strokes: num(h.value), par: pars[h.period - 1] ?? null })),
    }));
    const roundScores = (x.linescores ?? []).map((r: any) => (r.value ? String(r.value) : "—"));
    const posName = st.position?.displayName ?? "";
    const out = /cut|wd|dq/i.test(st.type?.name ?? "") || /cut|wd|dq/i.test(posName) || (round > 2 && (posName === "-" || posName === ""));
    return {
      id: String(x.id),
      pos: out && (posName === "-" || !posName) ? "CUT" : posName || String(x.sortOrder ?? ""),
      name: x.athlete?.displayName ?? "",
      ...(x.athlete?.flag?.href ? { flag: x.athlete.flag.href } : {}),
      ...(x.athlete?.headshot?.href ? { headshot: x.athlete.headshot.href } : {}),
      main: typeof x.score === "object" ? x.score?.displayValue ?? "" : String(x.score ?? ""),
      cells: [
        st.type?.state === "pre" && st.teeTime ? new Date(st.teeTime).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) : (x.statistics?.find?.((s: any) => s.name === "scoreToPar")?.displayValue ?? st.todayDetail ?? "—"),
        st.displayThru ? (st.displayThru === "18" ? "F" : st.displayThru) : st.type?.state === "post" ? "F" : "—",
        ...[0, 1, 2, 3].map((i) => roundScores[i] ?? "—"),
      ],
      ...(typeof x.movement === "number" ? { move: x.movement } : {}),
      out,
      rounds,
      athleteId: String(x.athlete?.id ?? x.id),
      ...(st.teeTime ? { tee: { at: st.teeTime, startHole: st.startHole ?? 1 } } : {}),
    } satisfies FieldRow;
  });
  const firstOut = rows.findIndex((r) => r.out);
  if (firstOut > 0) cutLine = rows[firstOut - 1]?.main;
  // Live projected cut before the cut round ends, using the event's own rule.
  const cutRule = golfCutRule(String(ev.name ?? ""), comp?.competitors?.length ?? 0, ev.tournament ?? comp?.tournament ?? null);
  if (round <= cutRule.afterRound && firstOut < 0 && cutRule.hasCut) {
    const cut = projectedCut(rows.map((r) => toPar(r.main)), cutRule.spots);
    if (cut != null) {
      cutLine = cut === 0 ? "E" : cut > 0 ? `+${cut}` : String(cut);
      for (const r of rows) {
        const c = cutStatus(toPar(r.main), cut);
        if (c) r.cut = c;
      }
    }
  }

  // Highlights straight from the hole-by-hole cards: eagles or better and birdie runs this round.
  const feed: FeedItem[] = [];
  for (const r of rows.slice(0, 60)) {
    const cur = r.rounds?.find((x) => x.round === round);
    if (!cur) continue;
    let streak = 0;
    for (const h of cur.holes) {
      if (h.strokes == null || h.par == null) continue;
      const diff = h.strokes - h.par;
      if (diff <= -2) feed.push({ id: `${r.id}-${h.hole}`, label: `R${round} · #${h.hole}`, text: `${diff <= -3 ? "Albatross" : h.strokes === 1 ? "Hole-in-one" : "Eagle"} — ${r.name} (${r.pos}, ${r.main})`, tone: "good" });
      if (h.strokes === 1 && diff > -2) feed.push({ id: `${r.id}-${h.hole}-ace`, label: `R${round} · #${h.hole}`, text: `Hole-in-one — ${r.name}`, tone: "good" });
      streak = diff < 0 ? streak + 1 : 0;
      if (streak === 3) feed.push({ id: `${r.id}-${h.hole}-run`, label: `R${round} · thru ${h.hole}`, text: `${r.name} has three birdies or better in a row`, tone: "good" });
      if (diff >= 2) feed.push({ id: `${r.id}-${h.hole}-dbl`, label: `R${round} · #${h.hole}`, text: `${diff === 2 ? "Double bogey" : "Triple bogey+"} — ${r.name} (${r.pos})`, tone: "bad" });
    }
  }
  const movers = [...rows].filter((r) => (r.move ?? 0) >= 10).sort((a, b) => (b.move ?? 0) - (a.move ?? 0)).slice(0, 5);
  for (const m of movers) feed.unshift({ id: `mv-${m.id}`, label: "Mover", text: `${m.name} up ${m.move} spots to ${m.pos} (${m.main})`, tone: "good" });

  const info: InfoItem[] = [];
  if (course) {
    info.push({ label: "Course", value: course.name });
    info.push({ label: "Par / yards", value: `${course.shotsToPar} · ${course.totalYards?.toLocaleString?.() ?? course.totalYards} yds` });
  }
  if (ev.displayPurse) info.push({ label: "Purse", value: ev.displayPurse });
  if (ev.defendingChampion?.athlete?.displayName) info.push({ label: "Defending champ", value: ev.defendingChampion.athlete.displayName });
  info.push({ label: "Cut", value: cutRule.hasCut ? `Top ${cutRule.spots} and ties after round ${cutRule.afterRound}` : "No cut" });
  info.push({ label: "Round", value: `${round} of ${comp?.format?.regulation?.periods ?? 4}` });

  // Hole difficulty from every scored hole in the field.
  const holeAgg = new Map<number, { sum: number; n: number }>();
  for (const r of rows) for (const rd of r.rounds ?? []) for (const h of rd.holes) {
    if (h.strokes == null) continue;
    const a = holeAgg.get(h.hole) ?? { sum: 0, n: 0 };
    a.sum += h.strokes;
    a.n += 1;
    holeAgg.set(h.hole, a);
  }
  const holes: any[] = course?.holes ?? [];
  const diffs = holes.map((h) => { const a = holeAgg.get(h.number); return a && a.n >= 10 ? a.sum / a.n - h.shotsToPar : null; });
  const order = diffs.map((d, i) => ({ d, i })).filter((x) => x.d != null).sort((a, b) => b.d! - a.d!);
  const holeStats = holes.map((h, i) => {
    const a = holeAgg.get(h.number);
    const avg = a && a.n >= 10 ? Math.round((a.sum / a.n) * 100) / 100 : null;
    const rank = order.findIndex((x) => x.i === i);
    return { hole: h.number, par: h.shotsToPar, yards: num(h.totalYards), avg, rank: rank >= 0 ? rank + 1 : null };
  });

  // Leaders from the hole-by-hole cards.
  const leaders: Array<{ label: string; name: string; value: string }> = [];
  let birdies: { name: string; n: number } | null = null;
  let lowRound: { name: string; v: number; r: number } | null = null;
  for (const r of rows) {
    let b = 0;
    for (const rd of r.rounds ?? []) {
      for (const h of rd.holes) if (h.strokes != null && h.par != null && h.strokes < h.par) b += 1;
      const v = Number(rd.total);
      const strokes = rd.holes.reduce((s2, h) => s2 + (h.strokes ?? 0), 0);
      if (rd.holes.length === 18 && (!lowRound || strokes < lowRound.v)) lowRound = { name: r.name, v: strokes, r: rd.round };
      void v;
    }
    if (!birdies || b > birdies.n) birdies = { name: r.name, n: b };
  }
  if (birdies?.n) leaders.push({ label: "Most birdies+", name: birdies.name, value: String(birdies.n) });
  if (lowRound) leaders.push({ label: "Low round", name: lowRound.name, value: `${lowRound.v} (R${lowRound.r})` });
  const mover = [...rows].sort((a, b) => (b.move ?? 0) - (a.move ?? 0))[0];
  if (mover?.move && mover.move > 0) leaders.push({ label: "Biggest mover", name: mover.name, value: `▲${mover.move}` });
  const hardest = holeStats.find((h) => h.rank === 1);
  if (hardest?.avg != null) leaders.push({ label: "Hardest hole", name: `No. ${hardest.hole} · par ${hardest.par}`, value: `${hardest.avg} avg` });

  // Position after each round for the top 10 (feed reports it per round).
  const palette = ["#F5B700", "#00A6FB", "#FF5D73", "#7BE0AD", "#B388FF", "#FF9F1C", "#2EC4B6", "#E71D36", "#9BC53D", "#C3C3E6"];
  const chartSeries: ChartSeries[] = (comp?.competitors ?? [])
    .slice()
    .sort((a: any, b: any) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999))
    .slice(0, 10)
    .map((x: any, i: number) => ({ id: String(x.id), name: x.athlete?.shortName ?? x.athlete?.displayName ?? "", color: palette[i]!, points: (x.linescores ?? []).map((l: any) => num(l.currentPosition)) }));
  const chart = chartSeries.some((c) => c.points.filter((p) => p != null).length > 1) ? { title: "Position after each round · top 10", invert: true, xLabel: "Round", series: chartSeries } : undefined;

  const venueFacts: InfoItem[] = [];
  if (course) {
    venueFacts.push({ label: "Course", value: course.name }, { label: "Par", value: String(course.shotsToPar) });
    if (course.totalYards) venueFacts.push({ label: "Yards", value: Number(course.totalYards).toLocaleString("en-US") });
  }
  if (ev.displayPurse) venueFacts.push({ label: "Purse", value: ev.displayPurse });
  const firstTee = rows.map((r) => r.tee?.at).filter(Boolean).sort()[0];

  return {
    statusLine: (() => {
      const lead = golfLeaderLine(rows.filter((r) => !r.out).map((r) => ({ pos: r.pos, name: r.name, main: r.main, thru: r.cells[1] ?? "" })));
      const champ = rows.find((r) => !r.out);
      if (state === "post") return champ?.main ? `Final · ${champ.name} wins at ${champ.main.replace(/^-/, "−")}` : "Final";
      return [`Round ${round}`, state === "in" ? lead || "In progress" : ""].filter(Boolean).join(" · ");
    })(),
    ...(state === "pre" && firstTee ? { countdownTo: firstTee } : {}),
    venueFacts,
    weather: await weatherAt([course?.address?.city, course?.address?.state, course?.address?.country, ...placeGuesses(course?.name)].filter(Boolean) as string[]),
    ...(chart ? { chart } : {}),
    leaders,
    pastWinners: ev.defendingChampion?.athlete?.displayName ? [{ year: "Defending", name: ev.defendingChampion.athlete.displayName }] : [],
    holeStats,
    sport: "golf",
    id: eventId,
    name: ev.name,
    venue: course?.name ?? "",
    state,
    detail: comp?.status?.type?.detail ?? "",
    sessions: [],
    session: "",
    columns: ["Today", "Thru", "R1", "R2", "R3", "R4"],
    mainLabel: "Tot",
    rows,
    ...(cutLine ? { cutLine } : {}),
    feed: feed.slice(0, 80),
    info,
    pars,
    updatedAt: new Date().toISOString(),
  };
}

async function golfStandings(competition: string): Promise<EventStandings> {
  const league = golfLeague(competition);
  const year = new Date().getUTCFullYear();
  return cached(`golf:stand:${league}:${year}`, 6 * 3_600_000, async () => {
    const base = `https://sports.core.api.espn.com/v2/sports/golf/leagues/${league}/seasons/${year}/types/2/standings/0`;
    const d = await json<any>(base);
    const stat = (r: any, n: string) => r.records?.[0]?.stats?.find((x: any) => x.name === n);
    const list = (d?.standings ?? [])
      .map((r: any) => ({ r, pts: Number(stat(r, "cupPoints")?.value ?? 0) }))
      .filter((x: any) => x.pts > 0)
      .sort((a: any, b: any) => b.pts - a.pts)
      .slice(0, 60);
    const names = await Promise.all(list.map((x: any) => json<any>(String(x.r.athlete?.$ref ?? "").replace("http://", "https://"))));
    const rows = list.map((x: any, i: number) => ({
      pos: String(i + 1),
      name: names[i]?.displayName ?? names[i]?.fullName ?? "—",
      sub: [stat(x.r, "tournamentsPlayed")?.displayValue && `${stat(x.r, "tournamentsPlayed").displayValue} events`, stat(x.r, "scoringAverage")?.displayValue && `${Number(stat(x.r, "scoringAverage").value).toFixed(2)} avg`].filter(Boolean).join(" · "),
      cells: [Math.round(x.pts).toLocaleString("en-US"), stat(x.r, "wins")?.displayValue ?? "0", stat(x.r, "topTenFinishes")?.displayValue ?? "0", stat(x.r, "cutsMade")?.displayValue ?? "—"],
    }));
    if (!rows.length) {
      // Season off or no points table: list this season's winners instead of a dead end.
      const board = await golfBoard(competition);
      return {
        title: "Season winners",
        columns: [],
        rows: board.filter((e) => e.state === "post" && e.headline).reverse().map((e, i) => ({ pos: String(i + 1), name: e.headline.replace(/^Winner:\s*/, ""), sub: e.name, cells: [] })),
      } satisfies EventStandings;
    }
    return { title: league === "lpga" ? `Race to CME Globe · ${year}` : `FedEx Cup · ${year}`, columns: ["Pts", "Wins", "Top 10", "Cuts"], rows } satisfies EventStandings;
  });
}

// ───────────────────────── Tennis ─────────────────────────

const tennisTour = (competition: string) => (competition === "wta" ? "wta" : "atp");

async function tennisBoard(competition: string): Promise<EventCard[]> {
  const tour = tennisTour(competition);
  const sb = await cached(`tennis:sb:${tour}`, 15_000, () => json<any>(`${ESPN}/tennis/${tour}/scoreboard`));
  const current: EventCard[] = (sb?.events ?? []).map((ev: any) => {
    const matches: any[] = (ev.groupings ?? []).flatMap((g: any) => g.competitions ?? []);
    const live = matches.filter((m) => espnState(m.status) === "in").length;
    const done = matches.length > 0 && matches.every((m) => espnState(m.status) === "post");
    // Singles draw first: its final decides the headline.
    const parsed = parseTennisMatches(ev);
    const singles = parsed.filter((m) => /singles/i.test(m.group));
    const champion = tennisChampionLine(singles.length ? singles : parsed);
    const state: EventState = live ? "in" : done || Date.parse(ev.endDate) < Date.now() ? "post" : Date.now() > Date.parse(ev.date) ? "in" : "pre";
    return {
      id: String(ev.id),
      name: ev.name,
      venue: ev.venue?.displayName ?? matches[0]?.venue?.fullName ?? "",
      start: ev.date,
      end: ev.endDate,
      state,
      detail: live ? `${live} match${live === 1 ? "" : "es"} live` : `${matches.length} matches`,
      headline: champion,
      major: Boolean(ev.major),
    } satisfies EventCard;
  });
  // Upcoming tournaments from the tour calendar, when the feed lists one.
  const seen = new Set(current.map((c) => c.id));
  const upcoming: EventCard[] = ((sb?.leagues?.[0]?.calendar ?? []) as any[]).flatMap((c) => {
    const id = String(c?.id ?? c?.event?.$ref?.match(/events\/([\w-]+)/)?.[1] ?? "");
    const start = String(c?.startDate ?? "");
    if (!id || seen.has(id) || !start || Date.parse(c?.endDate ?? start) < Date.now()) return [];
    return [{ id, name: String(c?.label ?? c?.name ?? "Tournament"), venue: "", start, end: String(c?.endDate ?? start), state: "pre" as EventState, detail: "", headline: "" }];
  });
  return [...current, ...upcoming];
}

function tennisSide(c: any): TennisSide {
  return {
    name: c?.athlete?.displayName ?? c?.roster?.shortDisplayName ?? ((c?.athletes ?? []).map((a: any) => a.shortName ?? a.displayName).join(" / ") || "TBD"),
    ...(c?.id && c?.type !== "team" ? { athleteId: String(c.id) } : {}),
    ...(c?.athlete?.flag?.href ? { flag: c.athlete.flag.href } : {}),
    ...(c?.curatedRank?.current ? { seed: String(c.curatedRank.current) } : c?.seed ? { seed: String(c.seed) } : {}),
    sets: (c?.linescores ?? []).map((l: any) => ({ games: num(l.value), tiebreak: num(l.tiebreak), won: Boolean(l.winner) })),
    winner: Boolean(c?.winner),
    serving: Boolean(c?.possession),
  };
}

export function parseTennisMatches(ev: any): TennisMatch[] {
  return (ev?.groupings ?? []).flatMap((g: any) =>
    (g.competitions ?? []).map((m: any) => {
      const cs = [...(m.competitors ?? [])].sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
      return {
        id: String(m.id),
        group: g.grouping?.displayName ?? "",
        round: m.round?.displayName ?? m.type?.text ?? "",
        court: m.venue?.court ?? "",
        start: m.date ?? "",
        state: espnState(m.status),
        detail: m.status?.type?.shortDetail ?? "",
        sides: [tennisSide(cs[0]), tennisSide(cs[1])] as [TennisSide, TennisSide],
        note: m.notes?.[0]?.text ?? "",
      } satisfies TennisMatch;
    }),
  );
}

async function tennisDetail(competition: string, eventId: string, requested = ""): Promise<EventDetail | null> {
  const tour = tennisTour(competition);
  const sb = await cached(`tennis:sb:${tour}`, 6_000, () => json<any>(`${ESPN}/tennis/${tour}/scoreboard`));
  const ev = (sb?.events ?? []).find((e: any) => String(e.id) === eventId);
  if (!ev) return null;
  const matches = parseTennisMatches(ev);
  const groups = [...new Set(matches.map((m) => m.group))];
  const session = pickSession(groups, requested);
  // Rankings next to every name (matched by provider athlete id).
  const ranks = await cached(`tennis:rank:${tour}`, 60 * 60_000, () => json<any>(`${ESPN}/tennis/${tour}/rankings`));
  const rankBy = new Map<string, number>((ranks?.rankings?.[0]?.ranks ?? []).map((r: any) => [String(r.athlete?.id), Number(r.current)]));
  for (const m of matches) for (const sd of m.sides) {
    const r = sd.athleteId ? rankBy.get(sd.athleteId) : undefined;
    if (r) sd.rank = r;
  }
  const feed: FeedItem[] = matches
    .filter((m) => m.state === "post" && m.note)
    .sort((a, b) => b.start.localeCompare(a.start))
    .slice(0, 40)
    .map((m) => ({ id: m.id, label: [m.round, m.group].filter(Boolean).join(" · ") || "Result", text: m.note, tone: "neutral", at: m.start }));
  const live = matches.filter((m) => m.state === "in").length;
  const info: InfoItem[] = [
    { label: "Venue", value: ev.venue?.displayName ?? matches[0]?.court?.split(",")[0] ?? "Not available" },
    { label: "Dates", value: `${new Date(ev.date).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${new Date(ev.endDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` },
    { label: "Draws", value: groups.join(", ") || "—" },
    { label: "Matches", value: `${matches.length} · ${matches.filter((m) => m.state === "post").length} done${live ? ` · ${live} live` : ""}` },
  ];
  const winner = ev.previousWinners?.[0];
  if (winner?.athlete?.displayName) info.push({ label: "Last champion", value: winner.athlete.displayName });
  const venueName = ev.venue?.displayName ?? "";
  const surface = ev.venue?.court ?? ev.venue?.surface ?? "";
  const drawSize = matches.filter((m) => m.group === session && /round 1|1st round|round of (128|64|32)/i.test(m.round)).length * 2;
  const champion = matches.find((m) => m.group === session && /^final$/i.test(m.round) && m.state === "post");
  const firstPre = matches.filter((m) => m.state === "pre" && m.start).map((m) => m.start).sort()[0];
  return {
    statusLine: live ? `${live} match${live === 1 ? "" : "es"} live` : champion ? tennisChampionLine([champion]) : "",
    note: "Set scores update live. Point-by-point scoring isn't published by the feed.",
    ...(!live && firstPre ? { countdownTo: firstPre } : {}),
    venueFacts: [
      ...(venueName ? [{ label: "Venue", value: venueName }] : []),
      ...(surface ? [{ label: "Surface", value: String(surface) }] : []),
      ...(drawSize ? [{ label: "Draw", value: String(drawSize) }] : []),
      { label: "Matches", value: String(matches.filter((m) => m.group === session).length) },
    ],
    weather: await weatherAt(placeGuesses(venueName)),
    pastWinners: (ev.previousWinners ?? []).slice(0, 4).map((w: any) => ({ year: "Last year", name: w.athlete?.displayName ?? w.displayName ?? "", note: w.type?.text ?? "" })).filter((w: any) => w.name),
    sport: "tennis",
    id: eventId,
    name: ev.name,
    venue: info[0]!.value,
    state: live ? "in" : matches.every((m) => m.state === "post") ? "post" : "pre",
    detail: live ? `${live} live` : "",
    sessions: groups.map((g) => ({ id: g, label: g.replace("Men's ", "").replace("Women's ", ""), state: (matches.some((m) => m.group === g && m.state === "in") ? "in" : "pre") as EventState, start: "" })),
    session,
    columns: [],
    mainLabel: "",
    rows: [],
    feed,
    info,
    matches,
    updatedAt: new Date().toISOString(),
  };
}

async function tennisStandings(competition: string): Promise<EventStandings> {
  const tour = tennisTour(competition);
  const data = await cached(`tennis:rank:${tour}`, 60 * 60_000, () => json<any>(`${ESPN}/tennis/${tour}/rankings`));
  const list = data?.rankings?.[0]?.ranks ?? [];
  return {
    title: `${tour.toUpperCase()} rankings`,
    columns: ["Pts", "Move"],
    rows: list.slice(0, 100).map((r: any) => ({
      pos: String(r.current),
      name: r.athlete?.displayName ?? "",
      sub: r.athlete?.flagAltText ?? r.athlete?.citizenship ?? "",
      cells: [String(r.points ?? "—"), r.previous && r.current ? String(r.previous - r.current) : "—"],
    })),
    ...(list.length ? {} : { note: "Rankings are not available right now." }),
  };
}

// ───────────────────────── public API ─────────────────────────

export async function getEventBoard(sport: EventSport, competition: string) {
  const key = `board:${sport}:${competition}`;
  const events = await durableEvent<EventCard[]>(key, 20_000, async () => {
    const list =
      sport === "nascar" ? await nascarBoard(competition)
      : sport === "f1" ? await f1Board()
      : sport === "golf" ? await golfBoard(competition)
      : await tennisBoard(competition);
    if (!list || list.length === 0) return null;
    if (sport === "tennis") list.push(...(await finishedTennis(competition, list)));
    const settled = settleBoard(list, Date.now());
    const live = settled.filter((e) => e.state === "in").length;
    return { value: settled, meta: { sport, kind: "board", competition, state: live > 0 ? "in" : "", liveCount: live, rows: settled.length } };
  });
  // A stored copy is kept when the feed goes empty (tennis between seasons): an event in it
  // that ended days ago must not keep reading as live, or every job keeps polling it.
  return { events: settleBoard(events ?? [], Date.now()), updatedAt: new Date().toISOString() };
}

/**
 * The tennis feed only lists this week's tournaments; once one rotates out it
 * would vanish. Finished events kept from the stored board stay listed as
 * results (newest 8).
 */
async function finishedTennis(competition: string, current: EventCard[]): Promise<EventCard[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as any).from("event_snapshots").select("payload").eq("key", `board:tennis:${competition}`).maybeSingle();
  const prev = (Array.isArray(data?.payload) ? data.payload : []) as EventCard[];
  const ids = new Set(current.map((c) => c.id));
  return prev
    .filter((e) => !ids.has(e.id) && (e.state === "post" || Date.parse(e.end ?? e.start) < Date.now()))
    .map((e) => ({ ...e, state: "post" as EventState }))
    .sort((a, b) => (b.end ?? b.start).localeCompare(a.end ?? a.start))
    .slice(0, 8);
}

export async function getEventDetail(sport: EventSport, competition: string, eventId: string, session = "") {
  const key = `detail:${sport}:${competition}:${eventId}:${session}`;
  // Live events refresh every few seconds; upcoming each minute; finished ones are kept as results.
  const fresh = (d: EventDetail | null) => (!d ? 3_000 : d.state === "in" ? 3_000 : d.state === "pre" ? 60_000 : 10 * 60_000);
  const detail = await durableEvent<EventDetail>(key, fresh, async () => {
    const d =
      sport === "nascar" ? await nascarDetail(competition, eventId, session)
      : sport === "f1" ? await f1Detail(eventId, session)
      : sport === "golf" ? await golfDetail(competition, eventId)
      : await tennisDetail(competition, eventId, session);
    if (!d) return null;
    const rows = d.rows.length + (d.matches?.length ?? 0);
    return { value: d, meta: { sport, kind: "detail", competition, state: d.state === "in" ? "in" : d.state, liveCount: d.state === "in" ? 1 : 0, rows } };
  });
  return detail;
}

export async function getEventStandings(sport: EventSport, competition: string) {
  const empty: EventStandings = { title: "Standings", columns: [], rows: [] };
  const out = await durableEvent<EventStandings>(`standings:${sport}:${competition}`, 30 * 60_000, async () => {
    const s =
      sport === "nascar" ? await nascarStandings(competition)
      : sport === "f1" ? await f1Standings()
      : sport === "golf" ? await golfStandings(competition)
      : await tennisStandings(competition);
    if (!s || s.rows.length === 0) return null;
    return { value: s, meta: { sport, kind: "standings", competition, rows: s.rows.length } };
  });
  return out ?? empty;
}

// ───────────────────────── profiles ─────────────────────────

export async function getEventProfile(sport: EventSport, competition: string, eventId: string, athleteId: string): Promise<EventProfile | null> {
  // A golfer's sheet carries this week's scorecard, so it refreshes like a live detail.
  const fresh = sport === "golf" ? 60_000 : 6 * 3_600_000;
  return durableEvent<EventProfile>(`profile:${sport}:${competition}:${eventId}:${athleteId}`, fresh, async () => {
    const p = await buildEventProfile(sport, competition, eventId, athleteId);
    return p ? { value: p, meta: { sport, kind: "profile", competition, rows: p.stats.length } } : null;
  });
}

async function buildEventProfile(sport: EventSport, competition: string, eventId: string, athleteId: string): Promise<EventProfile | null> {
  if (sport === "golf") {
    const league = golfLeague(competition);
    const d = await cached(`golf:ps:${eventId}:${athleteId}`, 60_000, () => json<any>(`https://site.web.api.espn.com/apis/site/v2/sports/golf/${league}/leaderboard/${eventId}/playersummary?player=${athleteId}`));
    if (!d?.profile) return null;
    const p = d.profile;
    const keep = ["scoreToPar", "driveDistAvg", "driveAccuracyPct", "gir", "puttsGirAvg", "birdies", "eagles", "pars", "bogeys", "sandSaves", "scrambling"];
    return {
      name: p.displayName,
      ...(p.headshot ? { headshot: p.headshot } : {}),
      bio: [p.age && { label: "Age", value: String(p.age) }, p.birthPlace && { label: "From", value: p.birthPlace }, p.college && { label: "College", value: p.college }, p.hand && { label: "Plays", value: p.hand === "L" ? "Left-handed" : "Right-handed" }].filter(Boolean) as InfoItem[],
      stats: (d.stats ?? []).filter((x: any) => keep.includes(x.name) || /putt|drive|green|scramb|sand/i.test(x.name)).filter((x: any) => x.displayValue && x.displayValue !== "--").slice(0, 12).map((x: any) => ({ label: String(x.displayName).trim(), value: x.displayValue })),
      results: (d.rounds ?? []).filter((r: any) => r.value != null && (r.linescores ?? []).length).map((r: any) => ({ label: `Round ${r.period}`, value: (r.linescores ?? []).length < 18 ? `${r.displayValue ?? ""} thru ${(r.linescores ?? []).length}` : `${r.value} (${r.displayValue ?? ""})` })),
      scorecard: (d.rounds ?? []).map((r: any) => ({
        round: r.period,
        total: r.displayValue ?? "",
        holes: (r.linescores ?? []).map((h: any) => ({ hole: h.period, strokes: num(h.value), par: num(h.par) })).sort((a: any, b: any) => a.hole - b.hole),
      })),
    };
  }
  if (sport === "nascar") {
    const series = NASCAR_SERIES[competition] ?? 1;
    const pts = await cached(`nascar:pts:${series}`, 10 * 60_000, () => json<any[]>(`${NASCAR}/cacher/${nascarYear()}/${series}/racinginsights-points-feed.json`));
    const r = (pts ?? []).find((x) => String(x.driver_id) === athleteId);
    if (!r) return null;
    return {
      name: r.driver_name,
      bio: [{ label: "Car", value: `#${r.car_no} · ${r.manufacturer ?? ""}` }],
      stats: [
        { label: "Points rank", value: String(r.position) },
        { label: "Points", value: String(r.points) },
        { label: "Behind leader", value: String(r.delta_leader ?? 0) },
        { label: "Starts", value: String(r.starts) },
        { label: "Wins", value: String(r.wins) },
        { label: "Top 5", value: String(r.top_5) },
        { label: "Top 10", value: String(r.top_10) },
        { label: "Poles", value: String(r.poles) },
        { label: "Laps led", value: String(r.laps_led) },
        { label: "Stage wins", value: String((r.stage_1_wins ?? 0) + (r.stage_2_wins ?? 0) + (r.stage_3_wins ?? 0)) },
        { label: "DNFs", value: String(r.dnf) },
      ],
      results: [],
    };
  }
  if (sport === "f1") {
    const ds = await cached("f1:ds", 30 * 60_000, () => json<any>("https://api.jolpi.ca/ergast/f1/current/driverStandings.json"));
    const row = (ds?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings ?? []).find((d: any) => String(d.Driver.permanentNumber) === athleteId);
    if (!row) return null;
    const res = await cached(`f1:dr:${row.Driver.driverId}`, 60 * 60_000, () => json<any>(`https://api.jolpi.ca/ergast/f1/current/drivers/${row.Driver.driverId}/results.json?limit=40`));
    const races: any[] = res?.MRData?.RaceTable?.Races ?? [];
    const finishes = races.map((r) => Number(r.Results?.[0]?.position)).filter(Number.isFinite);
    const podiums = finishes.filter((p) => p <= 3).length;
    return {
      name: `${row.Driver.givenName} ${row.Driver.familyName}`,
      bio: [{ label: "Team", value: row.Constructors?.[0]?.name ?? "" }, { label: "Nationality", value: row.Driver.nationality }, { label: "Born", value: row.Driver.dateOfBirth }],
      stats: [
        { label: "Championship", value: `P${row.position}` },
        { label: "Points", value: row.points },
        { label: "Wins", value: row.wins },
        { label: "Podiums", value: String(podiums) },
        ...(finishes.length ? [{ label: "Avg finish", value: (finishes.reduce((a, b) => a + b, 0) / finishes.length).toFixed(1) }] : []),
      ],
      results: races.slice(-8).reverse().map((r) => ({ label: r.raceName.replace(" Grand Prix", " GP"), value: `${r.Results?.[0]?.positionText === "R" ? "DNF" : `P${r.Results?.[0]?.position}`} · ${r.Results?.[0]?.points} pts` })),
    };
  }
  const tour = tennisTour(competition);
  const ranks = await cached(`tennis:rank:${tour}`, 60 * 60_000, () => json<any>(`${ESPN}/tennis/${tour}/rankings`));
  const r = (ranks?.rankings?.[0]?.ranks ?? []).find((x: any) => String(x.athlete?.id) === athleteId);
  const detail = await tennisDetail(competition, eventId);
  const mine = (detail?.matches ?? []).filter((m) => m.sides.some((x) => x.athleteId === athleteId));
  const name = r?.athlete?.displayName ?? mine[0]?.sides.find((x) => x.athleteId === athleteId)?.name;
  if (!name) return null;
  return {
    name,
    ...(r?.athlete?.headshot?.href ? { headshot: r.athlete.headshot.href } : {}),
    bio: r?.athlete?.flagAltText ? [{ label: "Country", value: r.athlete.flagAltText }] : [],
    stats: r ? [{ label: "Ranking", value: String(r.current) }, { label: "Points", value: String(r.points ?? "—") }, ...(r.previous ? [{ label: "Previous", value: String(r.previous) }] : [])] : [],
    results: mine.map((m) => {
      const me = m.sides.find((x) => x.athleteId === athleteId)!;
      const opp = m.sides.find((x) => x !== me)!;
      const score = me.sets.map((st, i) => `${st.games ?? ""}-${opp.sets[i]?.games ?? ""}`).join(" ");
      return { label: `${m.round} vs ${opp.name}`, value: m.state === "post" ? `${me.winner ? "W" : "L"} ${score}` : m.state === "in" ? `Live ${score}` : "Upcoming" };
    }),
  };
}

// ───────────────────────── Stubs ─────────────────────────

const SERIES_LABEL: Record<EventSport, Record<string, string>> = {
  nascar: { "": "NASCAR Cup Series", xfinity: "NASCAR Xfinity Series", truck: "NASCAR Truck Series" },
  f1: { "": "Formula 1" },
  golf: { "": "PGA Tour", lpga: "LPGA Tour" },
  tennis: { "": "ATP Tour", wta: "WTA Tour" },
};

/** Eastern calendar day of an ISO time. */
function easternDay(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Podium for a stub: winner and the next two, with the main number (gap, to-par). */
export function eventPodium(d: EventDetail | null): Array<{ team: string; label: string; player: string; stat: string; headshot: string }> {
  if (!d) return [];
  if (d.sport === "tennis") {
    const final = (d.matches ?? []).find((m) => /^final$/i.test(m.round) && m.state === "post");
    const w = final?.sides.find((s) => s.winner);
    return w ? [{ team: "", label: "Champion", player: w.name, stat: final?.note ?? "", headshot: "" }] : [];
  }
  return d.rows.filter((r) => !r.out).slice(0, 3).map((r, i) => ({
    team: "",
    label: i === 0 ? "Winner" : i === 1 ? "2nd" : "3rd",
    player: r.name,
    stat: r.main && r.main !== "Leader" ? r.main : "",
    headshot: r.headshot ?? "",
  }));
}

/**
 * Races, tournaments and Grands Prix running on a day, in the Stubs "find a
 * game" shape: the event is the home side, its series the away side.
 */
export async function lookupEventDay(sport: EventSport, date: string, competition: string) {
  const { events } = await getEventBoard(sport, competition);
  const series = SERIES_LABEL[sport][competition] ?? SERIES_LABEL[sport][""] ?? "";
  const onDay = events.filter((e) => {
    const start = easternDay(e.start);
    const end = easternDay(e.end ?? e.start) || start;
    return start && start <= date && date <= end;
  });
  return Promise.all(onDay.map(async (e) => {
    const detail = e.state === "pre" ? null : await getEventDetail(sport, competition, e.id).catch(() => null);
    const side = (name: string) => ({ code: "", name, logo: "", color: "", record: "", rank: null as number | null, score: 0 });
    return {
      externalId: e.id,
      competition,
      gameDate: date,
      startTime: e.start || null,
      status: e.state,
      statusDetail: e.detail,
      venue: detail?.venue || e.venue,
      home: side(e.name),
      away: side(series),
      leaders: e.state === "post" ? eventPodium(detail) : [],
      stage: e.major ? "Major" : "",
    };
  }));
}
