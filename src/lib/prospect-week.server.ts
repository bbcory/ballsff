/**
 * Scouting hub "This Week": the class's fantasy positions, their last game line (from the game
 * logs Prospects already stores) and the coming college games (the free college scoreboard,
 * read when someone opens the screen and kept 3 hours; nothing here runs on a timer).
 */
import type { LogRow, WeekGame, WeekProspect } from "./prospect-week";

export interface ProspectWeek { year: number; prospects: WeekProspect[]; logs: [string, { labels: string[]; rows: LogRow[] }][]; games: WeekGame[]; builtAt: string }

const FANTASY = new Set(["QB", "RB", "WR", "TE"]);
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

async function comingGames(): Promise<WeekGame[]> {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab("prospects:week-games:v1", 3 * 3_600_000, 24 * 3_600_000, async () => {
    const { espnJson } = await import("./espn-http.server");
    const from = new Date(), to = new Date(Date.now() + 21 * 86_400_000);
    type Ev = { id?: string; date?: string; status?: { type?: { state?: string } }; competitions?: { broadcasts?: { names?: string[] }[]; notes?: { headline?: string }[]; competitors?: { homeAway?: string; team?: { location?: string; displayName?: string; shortDisplayName?: string; abbreviation?: string } }[] }[] };
    const data = await espnJson<{ events?: Ev[] }>(`https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=${ymd(from)}-${ymd(to)}&groups=80&limit=300`).catch(() => null);
    const out: WeekGame[] = [];
    for (const e of data?.events ?? []) {
      const c = e.competitions?.[0];
      if (!e.id || !e.date || !c?.competitors?.length) continue;
      out.push({
        id: String(e.id), date: String(e.date), state: String(e.status?.type?.state ?? "pre"),
        label: c.notes?.[0]?.headline ? String(c.notes[0].headline).slice(0, 80) : null,
        tv: c.broadcasts?.[0]?.names?.[0] ? String(c.broadcasts[0].names[0]).slice(0, 20) : null,
        teams: c.competitors.map((t) => ({
          names: [t.team?.location, t.team?.displayName, t.team?.shortDisplayName].filter((x): x is string => typeof x === "string" && x.length > 0),
          short: String(t.team?.shortDisplayName ?? t.team?.location ?? t.team?.abbreviation ?? "TBD"),
          homeAway: String(t.homeAway ?? ""),
        })),
      });
    }
    return out;
  });
}

export async function prospectWeek(): Promise<ProspectWeek> {
  const [{ prospectBoard }, { durableLab }] = await Promise.all([import("./prospects.server"), import("./lab-cache.server")]);
  const board = await prospectBoard("nfl");
  const prospects: WeekProspect[] = board.rows.filter((r) => FANTASY.has(r.pos)).slice(0, 140).map((r) => ({ id: r.id, name: r.name, pos: r.pos, school: r.school, rank: r.rank, headshot: r.headshot, letter: r.grade?.letter ?? null }));
  const ids = prospects.map((p) => p.id);
  const logs = await durableLab(`prospects:week-logs:v1:nfl:${board.year}`, 30 * 60_000, 12 * 3_600_000, async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const out: [string, { labels: string[]; rows: LogRow[] }][] = [];
    const cut = Date.now() - 12 * 86_400_000;
    for (let i = 0; i < ids.length; i += 70) {
      const { data } = await supabaseAdmin.from("prospects").select("id, game_log").in("id", ids.slice(i, i + 70)).limit(70);
      for (const r of (data ?? []) as { id: string; game_log: { labels?: unknown; rows?: unknown } | null }[]) {
        const labels = Array.isArray(r.game_log?.labels) ? (r.game_log!.labels as unknown[]).map(String) : [];
        const rows = (Array.isArray(r.game_log?.rows) ? (r.game_log!.rows as Record<string, unknown>[]) : [])
          .map((g) => ({ date: String(g["date"] ?? ""), opponent: String(g["opponent"] ?? ""), homeAway: String(g["homeAway"] ?? ""), result: String(g["result"] ?? ""), score: String(g["score"] ?? ""), values: Array.isArray(g["values"]) ? (g["values"] as unknown[]).map(String) : [] }))
          // Only recent games are needed, which keeps the saved copy small.
          .filter((g) => { const t = Date.parse(g.date); return Number.isFinite(t) && t >= cut; });
        if (labels.length && rows.length) out.push([r.id, { labels, rows }]);
      }
    }
    return out;
  });
  const games = await comingGames().catch(() => [] as WeekGame[]);
  return { year: board.year, prospects, logs, games, builtAt: new Date().toISOString() };
}
