/**
 * Playoff mode UI: the bracket (with "Winner of #4/#5" slots), the league-home
 * hero that changes with the season (race → your round and what's on the
 * line → out or champion), the matchup-screen banner, and the one-time
 * moments when you advance or win it all.
 */
import { HomeTile } from "@/components/league/home/home-tile";
import { useEffect, useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Flame, Shield, Swords, Trophy } from "lucide-react";

import { AwardArt } from "@/components/finale/award-art";
import { celebrate } from "@/components/celebration";
import { leaguePlayoffsQuery, projectedBracketQuery, scoreboardQuery } from "@/lib/engine-queries";
import { buildBracketView, consolationView, nextOpponentLabel, playoffSituation, type BracketGameView, type BracketView, type Slot } from "@/lib/playoff-mode";
import type { SeedIn, PlayoffGameIn } from "@/lib/season-finale";

const f1 = (n: number | null) => (n === null ? "—" : (Math.round(n * 10) / 10).toFixed(1));

type PlayoffsData = {
  season: number;
  week: number;
  playoffWeeks: number[];
  fieldSize: number;
  seeds: { seed: number; bracket: string; teamId: string; name: string; logo: string | null }[];
  games: { week: number; round: string; home: { id: string; seed: number | null; name: string; points: number }; away: { id: string; seed: number | null; name: string; points: number }; final: boolean }[];
  consolationScores?: { teamId: string; week: number; points: number }[];
};

/** Everything playoff mode needs for one league, from the shared playoff + scoreboard queries. */
export function usePlayoffMode(leagueId: string | null, myTeamId: string | null) {
  const po = useQuery(leaguePlayoffsQuery(leagueId));
  const data = po.data as unknown as PlayoffsData | undefined;
  const nowWeek = data?.week ?? 0;
  const inPlayoffs = !!data && data.playoffWeeks.includes(nowWeek) && data.seeds.length > 0;
  const projected = useQuery({ ...projectedBracketQuery(leagueId), enabled: !!leagueId && !!data && !inPlayoffs && (data.playoffWeeks[0] ?? 99) - nowWeek <= 3 });
  const board = useQuery({ ...scoreboardQuery(leagueId, inPlayoffs ? nowWeek : null), refetchInterval: inPlayoffs ? 15_000 : false });

  return useMemo(() => {
    if (!data) return null;
    const names = new Map<string, string>();
    const logos = new Map<string, string | null>();
    for (const s of data.seeds) { names.set(s.teamId, s.name); logos.set(s.teamId, s.logo); }
    let seeds: SeedIn[] = data.seeds.map((s) => ({ teamId: s.teamId, seed: s.seed, bracket: s.bracket }));
    let projectedMode = false;
    type PEntry = { teamId: string; seed: number; name: string; logo: string | null } | null;
    const pRounds = ((projected.data as unknown as { rounds?: { games: { home: PEntry; away: PEntry }[] }[] } | undefined)?.rounds ?? []);
    if (!seeds.some((s) => s.bracket === "championship") && pRounds.length) {
      projectedMode = true;
      const seen = new Map<string, number>();
      for (const r of pRounds) for (const g of r.games) for (const e of [g.home, g.away]) if (e) { seen.set(e.teamId, e.seed); names.set(e.teamId, e.name); logos.set(e.teamId, e.logo); }
      seeds = [...seen.entries()].map(([teamId, seed]) => ({ teamId, seed, bracket: "championship" }));
    }
    const live = new Map<string, number>();
    for (const g of ((board.data as unknown as { games?: { home: { id: string; actual: number }; away: { id: string; actual: number } }[] } | undefined)?.games ?? [])) {
      live.set(g.home.id, g.home.actual); live.set(g.away.id, g.away.actual);
    }
    const games: PlayoffGameIn[] = data.games.map((g) => ({ week: g.week, round: g.round, final: g.final, home: { id: g.home.id, seed: g.home.seed, points: g.home.points }, away: { id: g.away.id, seed: g.away.seed, points: g.away.points } }));
    const view = buildBracketView({ seeds, games, weeks: data.playoffWeeks, nowWeek, live });
    const regularWeeks = (data.playoffWeeks[0] ?? nowWeek + 1) - 1;
    const situation = playoffSituation(view, { myTeamId, nowWeek, regularWeeks, seeds });
    const cons = data.consolationScores?.length || data.seeds.some((s) => s.bracket === "consolation")
      ? consolationView({
          seeds: data.seeds.map((s) => ({ teamId: s.teamId, seed: s.seed, bracket: s.bracket })), weeks: data.playoffWeeks, nowWeek,
          score: (t, w) => data.consolationScores?.find((x) => x.teamId === t && x.week === w)?.points ?? (w === nowWeek ? live.get(t) ?? null : null),
        })
      : null;
    // Which side of each game is "home" on the board, so a tap opens that game's matchup screen.
    const homes = new Set(((board.data as unknown as { games?: { home: { id: string } }[] } | undefined)?.games ?? []).map((g) => g.home.id));
    return { data, view, situation, names, logos, projectedMode, consolation: cons, nowWeek, fieldSize: data.fieldSize, homes };
  }, [data, projected.data, board.data, myTeamId, nowWeek]);
}

/* ------------------------------------------------------------ bracket */

export function PlayoffBracketView({ view, names, myTeamId, title }: { view: BracketView; names: Map<string, string>; myTeamId: string | null; title?: string }) {
  if (!view.rounds.length) return null;
  return (
    <section className="panel mb-4 overflow-hidden">
      {title && <h2 className="border-b border-border px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{title}</h2>}
      <div className="overflow-x-auto no-scrollbar">
        <div className="flex min-w-max gap-3 p-3">
          {view.rounds.map((r) => (
            <div key={r.round} className="flex w-[168px] shrink-0 flex-col">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{r.label}{r.week ? ` · Wk ${r.week}` : ""}</p>
              <div className="flex flex-1 flex-col justify-around gap-2">
                {r.games.map((g) => <BracketCell key={g.key} g={g} names={names} myTeamId={myTeamId} final={r.round === view.totalRounds - 1} />)}
              </div>
            </div>
          ))}
          <div className="flex w-[120px] shrink-0 flex-col items-center justify-center text-center">
            <AwardArt awardKey="champion" tier="champion" size={64} />
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-primary">Champion</p>
            <p className="mt-0.5 line-clamp-2 text-[13px] font-bold">{view.champion ? names.get(view.champion) ?? "Team" : "TBD"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function BracketCell({ g, names, myTeamId, final }: { g: BracketGameView; names: Map<string, string>; myTeamId: string | null; final: boolean }) {
  const mine = g.a.teamId === myTeamId || g.b.teamId === myTeamId;
  const row = (s: Slot, pts: number | null) => {
    const won = g.winner !== null && g.winner === s.teamId;
    const lost = g.winner !== null && s.teamId !== null && g.winner !== s.teamId;
    return (
      <div className={`flex items-center gap-1.5 px-2 py-1.5 ${lost ? "opacity-45" : ""} ${s.teamId === myTeamId ? "bg-primary/10" : ""}`}>
        <span className="num w-4 shrink-0 text-[10px] font-bold text-muted-foreground">{s.seed ?? ""}</span>
        <span className={`min-w-0 flex-1 truncate text-[12px] ${won ? "font-bold" : s.teamId ? "font-medium" : "italic text-muted-foreground"}`}>
          {s.teamId ? names.get(s.teamId) ?? "Team" : s.placeholder ?? "TBD"}
        </span>
        {g.status === "bye" ? null : <span className={`num shrink-0 text-[12px] ${won ? "font-bold text-success" : ""}`}>{pts === null ? "" : f1(pts)}</span>}
      </div>
    );
  };
  return (
    <div className={`overflow-hidden rounded-lg border ${final ? "border-primary/50" : mine ? "border-primary/40" : "border-border"} bg-surface-2`}>
      {g.status === "bye" ? (
        <>
          {row(g.a.teamId ? g.a : g.b, null)}
          <p className="border-t border-border px-2 py-1 text-[10px] font-semibold uppercase text-muted-foreground">Bye</p>
        </>
      ) : (
        <>
          {row(g.a, g.aPts)}
          <div className="border-t border-border" />
          {row(g.b, g.bPts)}
          {g.status === "live" && <p className="border-t border-border bg-destructive/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-destructive">Live</p>}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ league home hero */

/** Home tile for the weeks before the playoffs: your seed, or that you're outside the field. */
export function PlayoffRaceTile({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const pm = usePlayoffMode(leagueId, myTeamId);
  if (!pm || pm.situation.phase !== "race" || !myTeamId) return null;
  const s = pm.situation;
  const mine = pm.projectedMode ? pm.view.rounds[0]?.games.flatMap((g) => [g.a, g.b]).find((x) => x.teamId === myTeamId) : null;
  const left = `${s.weeksLeftInRegular} week${s.weeksLeftInRegular === 1 ? "" : "s"} left`;
  return (
    <HomeTile
      to="/playoffs"
      label="Playoff race"
      value={mine?.seed ? `#${mine.seed} seed` : "Out"}
      tone={mine?.seed ? "text-success" : ""}
      sub={mine?.seed ? `Top ${pm.fieldSize} get in · ${left}` : `Outside the top ${pm.fieldSize} · ${left}`}
    />
  );
}

export function PlayoffModeHero({ leagueId, myTeamId, skipRace = false }: { leagueId: string | null; myTeamId: string | null; /** The race banner is shown as a home tile instead. */ skipRace?: boolean }) {
  const pm = usePlayoffMode(leagueId, myTeamId);
  useAdvanceMoments(leagueId, pm);
  if (!pm) return null;
  if (skipRace && pm.situation.phase === "race" && myTeamId) return null;
  const { situation: s, names, view, data } = pm;
  const nm = (id: string | null | undefined) => (id ? names.get(id) ?? "Team" : "TBD");

  if (s.phase === "race") {
    const mine = pm.projectedMode ? view.rounds[0]?.games.flatMap((g) => [g.a, g.b]).find((x) => x.teamId === myTeamId) : null;
    return (
      <Link to="/playoffs" className="panel relative mb-4 block overflow-hidden border-primary/30 p-3">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,var(--color-primary)_0%,transparent_65%)] opacity-10" />
        <div className="relative flex items-center gap-3">
          <Flame className="h-6 w-6 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Playoff race · {s.weeksLeftInRegular} week{s.weeksLeftInRegular === 1 ? "" : "s"} left</p>
            <p className="text-[14px] font-bold">{mine?.seed ? `You're the #${mine.seed} seed right now. Top ${pm.fieldSize} get in.` : myTeamId ? `Outside the top ${pm.fieldSize} right now. Every week counts.` : `Top ${pm.fieldSize} make the playoffs.`}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
      </Link>
    );
  }
  if (s.phase !== "playoffs") return null;

  const final = (view.rounds.find((r) => r.week === pm.nowWeek)?.round ?? -1) === view.totalRounds - 1;
  return (
    <section className={`relative mb-4 overflow-hidden rounded-2xl border ${final ? "border-primary/60" : "border-primary/35"} bg-surface`}>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-20%,var(--color-primary)_0%,transparent_60%)] opacity-20" />
      <div className="relative px-3.5 pb-3.5 pt-3">
        <div className="flex items-center gap-2">
          {final ? <Trophy className="h-4 w-4 text-primary" /> : <Swords className="h-4 w-4 text-primary" />}
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-primary">{final ? "Championship week" : `Playoffs · ${s.roundLabel ?? "This week"}`}</p>
          <span className="ml-auto text-[10px] font-semibold text-muted-foreground">Week {data.week}</span>
        </div>

        {s.myStatus === "alive" && s.myGame && (
          <>
            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <TeamSide name={nm(myTeamId)} seed={s.mySeed} pts={s.myGame.a.teamId === myTeamId ? s.myGame.aPts : s.myGame.bPts} mine />
              <span className="font-display text-[22px] text-muted-foreground">VS</span>
              <TeamSide name={nm(s.opponent?.teamId)} seed={s.opponent?.seed ?? null} pts={s.myGame.a.teamId === myTeamId ? s.myGame.bPts : s.myGame.aPts} right />
            </div>
            <p className="mt-3 text-center text-[14px] font-bold">{s.stakes}</p>
            {!final && (() => {
              const n = nextOpponentLabel(view, s.myGame);
              return n ? <p className="mt-0.5 text-center text-[12px] text-muted-foreground">Next up if you win: {n.teamId ? nm(n.teamId) : n.label}</p> : null;
            })()}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/scores" className="flex h-10 items-center justify-center rounded-lg bg-primary text-[13px] font-bold text-primary-foreground">Your matchup</Link>
              <Link to="/playoffs" className="flex h-10 items-center justify-center rounded-lg border border-border text-[13px] font-semibold">Full bracket</Link>
            </div>
          </>
        )}
        {s.myStatus === "bye" && (
          <div className="mt-2">
            <p className="text-[16px] font-bold">Bye week. You've earned it.</p>
            <p className="text-[13px] text-muted-foreground">{s.stakes}</p>
            <Link to="/playoffs" className="mt-2 inline-flex text-[12px] font-semibold text-primary">See who you'll play →</Link>
          </div>
        )}
        {s.myStatus === "eliminated" && (
          <div className="mt-2 flex items-center gap-3">
            <Shield className="h-8 w-8 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold">Your run ended{s.eliminatedIn ? ` in the ${s.eliminatedIn}` : ""}.</p>
              <p className="text-[12px] text-muted-foreground">{s.eliminatedBy ? `${nm(s.eliminatedBy)} moved on. ` : ""}Awards Night and your Wrapped open after the title game.</p>
            </div>
          </div>
        )}
        {(s.myStatus === "missed" || s.myStatus === "none") && (
          <div className="mt-2">
            <p className="text-[14px] font-bold">{pm.consolation && myTeamId ? "You're playing for the consolation title." : `${view.rounds.find((r) => r.week === pm.nowWeek)?.games.filter((g) => g.status !== "bye").length ?? 0} games left standing.`}</p>
            {(() => {
              // Your consolation game this week (Dec 15, 2026, Cory: it didn't show anywhere for teams that missed).
              const cv = pm.consolation?.view;
              if (!cv || !myTeamId) return null;
              if (cv.champion === myTeamId) return <p className="mt-1 text-[13px] font-semibold text-primary">🏆 You won the consolation title.</p>;
              const r = cv.rounds.find((x) => x.week === pm.nowWeek);
              const g = r?.games.find((x) => x.a.teamId === myTeamId || x.b.teamId === myTeamId);
              if (!r || !g || g.status === "bye") {
                const out = cv.rounds.some((x) => x.games.some((y) => y.status === "done" && (y.a.teamId === myTeamId || y.b.teamId === myTeamId) && y.winner !== myTeamId));
                return <p className="mt-1 text-[12px] text-muted-foreground">{out ? "Your consolation run is over." : r ? "Bye this week in the consolation ladder." : "Your consolation run is over."}</p>;
              }
              // The game itself is a real matchup now (writeConsolation): the matchup card below shows it with live scores.
              const opp = g.a.teamId === myTeamId ? g.b : g.a;
              return <p className="mt-1 text-[12px] text-muted-foreground">{r.label} · vs {opp.teamId ? nm(opp.teamId) : "TBD"}. Higher score this week moves on.</p>;
            })()}
          </div>
        )}
        <RoundBoard pm={pm} myTeamId={myTeamId} />
        {s.myStatus !== "alive" && (
          <Link to="/playoffs" className="mt-3 flex h-10 items-center justify-center rounded-lg border border-border text-[13px] font-semibold">Full bracket</Link>
        )}
      </div>
    </section>
  );
}

/**
 * This round on league home for everyone (Dec 18, 2026, Cory: "need a way to see the playoff bracket in home
 * screen"): every championship and consolation game this week with live points; tap one for its matchup.
 */
function RoundBoard({ pm, myTeamId }: { pm: NonNullable<ReturnType<typeof usePlayoffMode>>; myTeamId: string | null }) {
  const nm = (id: string | null | undefined) => (id ? pm.names.get(id) ?? "Team" : "TBD");
  const groups: { title: string; games: BracketGameView[] }[] = [];
  const champ = pm.view.rounds.find((r) => r.week === pm.nowWeek);
  if (champ) groups.push({ title: champ.label, games: champ.games.filter((g) => g.status !== "bye") });
  const cons = pm.consolation?.view.rounds.find((r) => r.week === pm.nowWeek);
  if (cons) groups.push({ title: `Consolation · ${cons.label}`, games: cons.games.filter((g) => g.status !== "bye") });
  if (!groups.some((g) => g.games.length)) return null;
  const row = (g: BracketGameView) => {
    const home = g.a.teamId && pm.homes.has(g.a.teamId) ? g.a.teamId : g.b.teamId && pm.homes.has(g.b.teamId) ? g.b.teamId : g.a.teamId;
    const lead = g.aPts !== null && g.bPts !== null && g.aPts !== g.bPts ? (g.aPts > g.bPts ? "a" : "b") : null;
    const side = (slot: Slot, pts: number | null, me: "a" | "b") => (
      <span className={`flex min-w-0 items-center gap-1.5 ${me === "b" ? "flex-row-reverse text-right" : ""}`}>
        <span className="w-5 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{slot.seed ?? ""}</span>
        <span className={`truncate text-[12px] ${slot.teamId === myTeamId ? "font-bold text-primary" : lead === me ? "font-semibold" : "text-muted-foreground"}`}>{slot.teamId ? nm(slot.teamId) : slot.placeholder ?? "TBD"}</span>
        <span className={`num ml-auto shrink-0 text-[13px] tabular-nums ${me === "b" ? "ml-0 mr-auto" : ""} ${lead === me ? "font-bold text-foreground" : "text-muted-foreground"}`}>{f1(pts)}</span>
      </span>
    );
    const body = (
      <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {side(g.a, g.aPts, "a")}
        <span className={`text-[9px] font-bold uppercase ${g.status === "live" ? "text-success" : "text-muted-foreground"}`}>{g.status === "done" ? "Final" : g.status === "live" ? "Live" : "vs"}</span>
        {side(g.b, g.bPts, "b")}
      </span>
    );
    return home && pm.nowWeek ? (
      <Link key={g.key} to="/scores/$week/$home" params={{ week: String(pm.nowWeek), home }} className="block min-h-10 rounded-lg px-2 py-2 odd:bg-surface-2/40 active:bg-surface-2">{body}</Link>
    ) : (
      <div key={g.key} className="min-h-10 rounded-lg px-2 py-2 odd:bg-surface-2/40">{body}</div>
    );
  };
  return (
    <div className="mt-3 space-y-2">
      {groups.filter((g) => g.games.length).map((gr) => (
        <div key={gr.title}>
          <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{gr.title}</p>
          <div>{gr.games.map(row)}</div>
        </div>
      ))}
    </div>
  );
}

function TeamSide({ name, seed, pts, mine, right }: { name: string; seed: number | null; pts: number | null; mine?: boolean; right?: boolean }) {
  return (
    <div className={`min-w-0 ${right ? "text-right" : ""}`}>
      <p className="text-[10px] font-bold text-muted-foreground">{seed ? `#${seed} seed` : ""}</p>
      <p className={`truncate text-[15px] font-black ${mine ? "text-primary" : ""}`}>{name}</p>
      <p className="num text-[22px] font-bold leading-tight">{pts === null ? "—" : f1(pts)}</p>
    </div>
  );
}

/* ------------------------------------------------------------ matchup screen banner */

export function PlayoffMatchBanner({ leagueId, week, homeId, myTeamId }: { leagueId: string | null; week: number; homeId: string; myTeamId: string | null }) {
  const pm = usePlayoffMode(leagueId, myTeamId);
  if (!pm) return null;
  const round = pm.view.rounds.find((r) => r.week === week);
  const g = round?.games.find((x) => x.a.teamId === homeId || x.b.teamId === homeId);
  if (!round || !g || g.status === "bye") {
    // A consolation game (saved as a real matchup, Dec 15, 2026): its own banner.
    const cv = pm.consolation?.view;
    const cr = cv?.rounds.find((r) => r.week === week);
    const cg = cr?.games.find((x) => x.a.teamId === homeId || x.b.teamId === homeId);
    if (!cv || !cr || !cg || cg.status === "bye") return null;
    const last = cr.round === cv.totalRounds - 1;
    const cn = (id: string | null) => (id ? pm.names.get(id) ?? "Team" : "TBD");
    return (
      <div className="mb-2 overflow-hidden rounded-xl border border-border bg-surface px-3 py-2 text-center">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-muted-foreground">Consolation · {last ? "Final" : cv.totalRounds - cr.round === 2 ? "Semifinal" : `Round ${cr.round + 1}`}</p>
        <p className="mt-0.5 text-[12px] font-semibold">
          {cg.status === "done" ? `${cn(cg.winner)} moved on.` : last ? "Winner takes the consolation title." : "Higher score moves on to the consolation final."}
        </p>
      </div>
    );
  }
  const final = round.round === pm.view.totalRounds - 1;
  const next = nextOpponentLabel(pm.view, g);
  const nm = (id: string | null) => (id ? pm.names.get(id) ?? "Team" : "TBD");
  return (
    <div className={`mb-2 overflow-hidden rounded-xl border ${final ? "border-primary/60 bg-primary/10" : "border-primary/30 bg-surface"} px-3 py-2 text-center`}>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-primary">{final ? "Championship" : round.label} · #{g.a.seed} vs #{g.b.seed}</p>
      <p className="mt-0.5 text-[12px] font-semibold">
        {final ? "Winner takes the title." : g.status === "done" ? `${nm(g.winner)} moved on.` : `Win or go home.${next ? ` Winner faces ${next.teamId ? nm(next.teamId) : next.label}.` : ""}`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------ moments */

function useAdvanceMoments(leagueId: string | null, pm: ReturnType<typeof usePlayoffMode>) {
  useEffect(() => {
    if (!leagueId || !pm || pm.situation.phase === "regular" || pm.situation.phase === "race") return;
    const s = pm.situation;
    const key = `bb-playoff-moment:${leagueId}:${pm.data.season}`;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(key) ?? "[]") as string[]; } catch { /* storage off */ }
    const mark = (id: string) => { try { localStorage.setItem(key, JSON.stringify([...seen, id].slice(-20))); } catch { /* storage off */ } };
    if (s.myStatus === "champion" && !seen.includes("champion")) {
      mark("champion");
      celebrate({ kicker: `${pm.data.season} season`, title: "League champion", sub: "Awards Night is up next.", share: { kind: "standings", path: "/playoffs", leagueId, kicker: `${pm.data.season} season`, title: "Won the league title", badge: "Champion" }, hero: <div className="flex justify-center"><AwardArt awardKey="champion" tier="champion" size={180} /></div> });
      return;
    }
    if (s.myStatus === "alive" && s.roundLabel && s.myGame && (s.myGame.round ?? 0) > 0 && !seen.includes(s.roundLabel)) {
      mark(s.roundLabel);
      const final = s.myGame.round === pm.view.totalRounds - 1;
      celebrate({ kicker: "Playoffs", title: final ? "You're in the title game" : `On to the ${s.roundLabel}`, ...(s.stakes ? { sub: s.stakes } : {}), hero: <div className="flex justify-center"><AwardArt awardKey={final ? "runner-up" : "playoff-high"} tier="major" size={150} /></div> });
    }
  }, [leagueId, pm]);
}
