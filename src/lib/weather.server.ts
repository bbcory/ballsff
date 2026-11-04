/**
 * Kickoff weather per game, cached into game_weather.
 *
 * Source is Open-Meteo, which is free and needs no key. Domes are recorded as
 * neutral so the model never docks an indoor game for wind.
 */

import { stadiumFor } from "./nfl-stadiums";
import { fetchWithTimeout } from "./http-timeout.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

interface ForecastPoint {
  tempF: number | null;
  windMph: number | null;
  precipPct: number | null;
}

async function fetchForecast(lat: number, lon: number, kickoff: Date): Promise<ForecastPoint | null> {
  const date = kickoff.toISOString().slice(0, 10);
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,wind_speed_10m,precipitation_probability` +
    `&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=UTC&start_date=${date}&end_date=${date}`;
  try {
    const res = await fetchWithTimeout(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      hourly?: { time?: string[]; temperature_2m?: number[]; wind_speed_10m?: number[]; precipitation_probability?: number[] };
    };
    const times = json.hourly?.time ?? [];
    if (!times.length) return null;
    const target = kickoff.getTime();
    let best = 0;
    let bestGap = Number.POSITIVE_INFINITY;
    times.forEach((t, i) => {
      const gap = Math.abs(new Date(`${t}Z`).getTime() - target);
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    });
    return {
      tempF: json.hourly?.temperature_2m?.[best] ?? null,
      windMph: json.hourly?.wind_speed_10m?.[best] ?? null,
      precipPct: json.hourly?.precipitation_probability?.[best] ?? null,
    };
  } catch {
    return null;
  }
}

/** Refresh weather for every scheduled game in a week. */
export async function syncWeather(season: number, week: number): Promise<number> {
  const db = await admin();
  const { data: games } = await db
    .from("nfl_games")
    .select("home_team, kickoff")
    .eq("season", season)
    .eq("week", week);

  const now = new Date().toISOString();
  const rows: Array<Record<string, unknown>> = [];

  for (const game of games ?? []) {
    const stadium = stadiumFor(game.home_team);
    if (!stadium) continue;
    const kickoff = game.kickoff ? new Date(game.kickoff) : null;
    if (stadium.dome || !kickoff || Number.isNaN(kickoff.getTime())) {
      rows.push({
        season,
        week,
        home_team: game.home_team,
        kickoff: game.kickoff,
        temp_f: null,
        wind_mph: stadium.dome ? 0 : null,
        precip_pct: stadium.dome ? 0 : null,
        is_dome: stadium.dome,
        source: "static",
        fetched_at: now,
      });
      continue;
    }
    const forecast = await fetchForecast(stadium.lat, stadium.lon, kickoff);
    rows.push({
      season,
      week,
      home_team: game.home_team,
      kickoff: game.kickoff,
      temp_f: forecast?.tempF ?? null,
      wind_mph: forecast?.windMph ?? null,
      precip_pct: forecast?.precipPct ?? null,
      is_dome: false,
      source: forecast ? "open-meteo" : "unavailable",
      fetched_at: now,
    });
  }

  if (rows.length) await db.from("game_weather").upsert(rows as never, { onConflict: "season,week,home_team" });
  return rows.length;
}

export interface TeamWeather {
  windMph: number | null;
  precipPct: number | null;
  dome: boolean;
  tempF: number | null;
}

/** Weather keyed by every team playing that week, home and away alike. */
export async function weatherByTeam(season: number, week: number): Promise<Map<string, TeamWeather>> {
  const db = await admin();
  const [{ data: weather }, { data: games }] = await Promise.all([
    db.from("game_weather").select("home_team, temp_f, wind_mph, precip_pct, is_dome").eq("season", season).eq("week", week),
    db.from("nfl_games").select("home_team, away_team").eq("season", season).eq("week", week),
  ]);

  const byHome = new Map<string, TeamWeather>();
  for (const row of weather ?? []) {
    byHome.set(row.home_team, {
      tempF: row.temp_f === null ? null : Number(row.temp_f),
      windMph: row.wind_mph === null ? null : Number(row.wind_mph),
      precipPct: row.precip_pct === null ? null : Number(row.precip_pct),
      dome: Boolean(row.is_dome),
    });
  }

  const map = new Map<string, TeamWeather>();
  for (const game of games ?? []) {
    const conditions = byHome.get(game.home_team) ?? { tempF: null, windMph: null, precipPct: null, dome: false };
    map.set(game.home_team, conditions);
    map.set(game.away_team, conditions);
  }
  return map;
}
