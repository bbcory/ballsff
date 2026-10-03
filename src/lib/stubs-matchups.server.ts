/**
 * Stubs "find by matchup": every game a team played since 2018 (optionally
 * only vs one opponent), pulled on demand from team schedules — never stored.
 */
import { espnJson } from "@/lib/espn-http.server";
import { easternDayKey, sportConfig, type SportKey } from "@/lib/sports-config";
import { eventStage, type DayGame } from "@/lib/sports-scores.server";

export const STUBS_FIRST_SEASON = 2018;

type J = any;
const memo = new Map<string, { at: number; v: Promise<J | null> }>();
function cachedJson(url: string, ttl: number) {
  const hit = memo.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.v;
  const v = espnJson<J>(url, { timeoutMs: 8_000 }).catch(() => null);
  memo.set(url, { at: Date.now(), v });
  if (memo.size > 600) memo.delete(memo.keys().next().value!);
  return v;
}

function sidePath(sport: SportKey, competition: string) {
  return sport === "soccer" && competition ? `soccer/${competition}` : sportConfig(sport).path;
}

function teamSide(c: J): DayGame["home"] {
  const t = c?.team ?? {};
  const score = typeof c?.score === "object" ? Number(c.score?.value ?? c.score?.displayValue ?? 0) : Number(c?.score ?? 0);
  return {
    code: t.abbreviation ?? "",
    name: t.displayName ?? t.location ?? "",
    logo: t.logos?.[0]?.href ?? t.logo ?? "",
    color: t.color ?? "",
    record: "",
    rank: c?.curatedRank?.current && c.curatedRank.current < 99 ? c.curatedRank.current : null,
    score: Number.isFinite(score) ? score : 0,
  };
}

export async function teamMatchups(sport: SportKey, competition: string, teamId: string, opponentId?: string): Promise<DayGame[]> {
  const path = sidePath(sport, competition);
  const now = new Date().getFullYear();
  const urls: string[] = [];
  for (let y = STUBS_FIRST_SEASON; y <= now + 1; y++) {
    const base = `https://site.api.espn.com/apis/site/v2/sports/${path}/teams/${teamId}/schedule?season=${y}`;
    urls.push(base);
    if (sport !== "soccer") urls.push(`${base}&seasontype=3`);
  }
  const pages = await Promise.all(urls.map((u, i) => cachedJson(u, i >= urls.length - 4 ? 30 * 60_000 : 24 * 3_600_000)));
  const byId = new Map<string, DayGame>();
  for (const [pi, page] of pages.entries()) {
    const postPage = urls[pi]!.includes("seasontype=3");
    for (const ev of (page?.events ?? []) as J[]) {
      const comp = ev.competitions?.[0];
      const cs = (comp?.competitors ?? []) as J[];
      if (!ev.id || cs.length < 2) continue;
      if (opponentId && !cs.some((c) => String(c.id ?? c.team?.id) === opponentId)) continue;
      const home = cs.find((c) => c.homeAway === "home") ?? cs[0];
      const away = cs.find((c) => c !== home)!;
      const st = comp?.status?.type ?? ev.status?.type ?? {};
      const state: DayGame["status"] = st.state === "in" ? "in" : st.completed || st.state === "post" ? "post" : "pre";
      const v = comp?.venue ?? {};
      const place = [v.address?.city, v.address?.state ?? v.address?.country].filter(Boolean).join(", ");
      byId.set(String(ev.id), {
        externalId: String(ev.id),
        competition,
        gameDate: easternDayKey(new Date(ev.date)),
        startTime: ev.date ?? null,
        status: state,
        statusDetail: st.shortDetail ?? st.detail ?? "",
        venue: [v.fullName, place].filter(Boolean).join(" · "),
        home: teamSide(home),
        away: teamSide(away),
        leaders: [],
        stage: sport === "soccer" ? "" : eventStage(ev, postPage),
      });
    }
  }
  return [...byId.values()].sort((a, b) => (b.startTime ?? b.gameDate).localeCompare(a.startTime ?? a.gameDate));
}

export async function fighterMatchups(fighterId: string, opponentId?: string): Promise<DayGame[]> {
  const { getUfcFightLog, headshotUrl } = await import("@/lib/ufc.server");
  const [log, profile] = await Promise.all([
    getUfcFightLog(fighterId),
    import("@/lib/ufc.server").then((m) => m.getUfcFighter(fighterId)).catch(() => null),
  ]);
  const me = profile?.name ?? "Fighter";
  return log
    .filter((f) => !opponentId || f.opponentId === opponentId)
    .filter((f) => new Date(f.date).getFullYear() >= STUBS_FIRST_SEASON)
    .map((f) => {
      const won = f.result === "W", lost = f.result === "L";
      const how = [f.method, f.round ? `R${f.round}` : "", f.time].filter(Boolean).join(" ");
      return {
        externalId: f.id,
        competition: "",
        gameDate: f.date ? easternDayKey(new Date(f.date)) : "",
        startTime: f.date || null,
        status: "post" as const,
        statusDetail: `${f.result === "D" ? "Draw" : won ? `${me} won` : lost ? `${f.opponent} won` : ""}${how ? ` · ${how}` : ""}`,
        venue: [f.event, f.weightClass].filter(Boolean).join(" · "),
        home: { code: "", name: me, logo: profile?.headshot ?? headshotUrl(fighterId), color: "", record: "", rank: null, score: won ? 1 : 0 },
        away: { code: "", name: f.opponent, logo: f.opponentHeadshot, color: "", record: "", rank: null, score: lost ? 1 : 0 },
        leaders: [],
        stage: f.rounds === 5 ? (/^UFC \d+/i.test(f.event) ? "Title fight" : "Main event") : "",
      };
    });
}
