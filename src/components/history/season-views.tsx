/**
 * History 2.0 season views (Dec 21, 2026): bracket, standings with finishes and luck, every week's
 * scoreboard and the season recap. All derived on the phone from getLore's games via history-season.ts.
 */
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Crown, Trophy } from "lucide-react";

import type { LoreGame } from "@/lib/league-lore";
import type { Lore } from "@/lib/league-lore.functions";
import {
  allPlay,
  seasonBracket,
  seasonFinishes,
  seasonRecap,
  weeklyBoard,
  type BracketGame,
  type BracketRound,
  type FinishKind,
  type SeasonBracket,
} from "@/lib/history-season";
import { GameLink, TeamLink } from "@/components/history/lore";

/** The app's own newest season is still being played until its title game is in. */
export function seasonInProgress(games: LoreGame[], season: number) {
  const newest = Math.max(...games.map((g) => g.season));
  return season === newest && games.some((g) => g.season === season && g.id.startsWith("n-"));
}

export function useSeason(data: Lore | undefined, season: number) {
  return useMemo(() => {
    if (!data) return null;
    const live = seasonInProgress(data.games, season);
    return {
      live,
      bracket: seasonBracket(data.games, season, live),
      finishes: seasonFinishes(data.games, season, live),
      allPlay: allPlay(data.games, season),
      weeks: weeklyBoard(data.games, season),
    };
  }, [data, season]);
}

const FINISH_TONE: Record<FinishKind, string> = {
  champion: "border-primary/60 bg-primary/15 text-primary",
  "runner-up": "border-foreground/30 bg-surface-2 text-foreground",
  semis: "border-border bg-surface-2 text-foreground",
  quarters: "border-border bg-surface-2 text-muted-foreground",
  early: "border-border bg-surface-2 text-muted-foreground",
  missed: "border-transparent text-muted-foreground",
  alive: "border-success/50 bg-success/10 text-success",
};

export function FinishBadge({ kind, label, small }: { kind: FinishKind; label: string; small?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-bold ${small ? "text-[9px]" : "text-[10px]"} ${FINISH_TONE[kind]}`}>
      {kind === "champion" && <Crown className="h-3 w-3" aria-hidden />}
      {label}
    </span>
  );
}

// ---------- Bracket ----------

const CARD_H = 64;
const GAP = 10;

function MatchCard({ g, name }: { g: BracketGame; name: (id: string) => string }) {
  const row = (s: BracketGame["a"]) => {
    const won = g.winner === s.team;
    const lost = g.winner && !won;
    return (
      <span className={`flex h-[26px] items-center gap-1.5 px-2 ${won ? "font-bold text-foreground" : lost ? "text-muted-foreground" : ""}`}>
        <span className="w-4 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{s.seed ?? ""}</span>
        <span className="min-w-0 flex-1 truncate text-[12px]">{name(s.team)}</span>
        <span className={`num shrink-0 text-[12px] tabular-nums ${won ? "text-primary" : ""}`}>{s.pts.toFixed(1)}</span>
      </span>
    );
  };
  return (
    <GameLink game={g.game} className="block overflow-hidden rounded-lg border border-border bg-surface active:bg-surface-2">
      <span className="block py-1" style={{ height: CARD_H }}>
        {row(g.a)}
        <span className="mx-2 block h-px bg-border/70" />
        {row(g.b)}
      </span>
    </GameLink>
  );
}

function ByeCard({ team, seed, name }: { team: string; seed: number | null; name: (id: string) => string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-dashed border-border px-2 text-[12px]" style={{ height: CARD_H }}>
      <span className="w-4 shrink-0 text-center text-[10px] font-bold text-muted-foreground">{seed ?? ""}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{name(team)}</span>
      <span className="shrink-0 text-[10px] font-bold uppercase text-muted-foreground">Bye</span>
    </div>
  );
}

type Item = { kind: "game"; g: BracketGame } | { kind: "bye"; team: string; seed: number | null };

/** The first round shown in bracket order: each next-round game's two slots, a feeder game or a bye. */
function firstColumn(br: SeasonBracket): Item[] {
  const [r0, r1] = br.rounds;
  if (!r0) return [];
  if (!r1 || !r0.byes.length) return r0.games.map((g) => ({ kind: "game", g }));
  const items: Item[] = [];
  const used = new Set<string>();
  for (const g of r1.games) for (const s of [g.a, g.b]) {
    const bye = r0.byes.find((b) => b.team === s.team);
    if (bye) { items.push({ kind: "bye", team: bye.team, seed: bye.seed }); continue; }
    const feeder = r0.games.find((x) => !used.has(x.id) && (x.a.team === s.team || x.b.team === s.team));
    if (feeder) { used.add(feeder.id); items.push({ kind: "game", g: feeder }); }
  }
  for (const g of r0.games) if (!used.has(g.id)) items.push({ kind: "game", g });
  return items;
}

function Column({ round, items, slots, name }: { round: BracketRound; items: Item[]; slots: number; name: (id: string) => string }) {
  return (
    <div className="w-[172px] shrink-0">
      <p className="mb-2 truncate text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{round.label} · W{round.week}</p>
      <div className="flex flex-col justify-around" style={{ height: slots * (CARD_H + GAP) }}>
        {items.map((it, i) => (it.kind === "game" ? <MatchCard key={it.g.id} g={it.g} name={name} /> : <ByeCard key={`bye-${it.team}-${i}`} team={it.team} seed={it.seed} name={name} />))}
      </div>
    </div>
  );
}

function BracketBoard({ rounds, champion, name, first }: { rounds: BracketRound[]; champion: string | null; name: (id: string) => string; first: Item[] }) {
  const slots = Math.max(1, first.length, ...rounds.map((r) => r.games.length));
  return (
    <div className="-mx-4 no-scrollbar overflow-x-auto overscroll-x-contain px-4 pb-2 [touch-action:pan-x_pan-y]" data-no-swipe-back data-no-pull>
      <div className="flex w-max gap-3">
        {rounds.map((r, i) => (
          <Column key={r.week} round={r} items={i === 0 ? first : r.games.map((g) => ({ kind: "game" as const, g }))} slots={slots} name={name} />
        ))}
        {champion && (
          <div className="w-[150px] shrink-0">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-primary">Champion</p>
            <div className="flex flex-col justify-around" style={{ height: slots * (CARD_H + GAP) }}>
              <div className="flex flex-col items-center gap-1 rounded-xl border border-primary/50 bg-primary/10 p-3 text-center">
                <Trophy className="h-7 w-7 text-primary" aria-hidden />
                <span className="text-sm font-black leading-tight">{name(champion)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function BracketView({ data, season }: { data: Lore; season: number }) {
  const s = useSeason(data, season);
  const name = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "Team";
  if (!s?.bracket) return <p className="panel p-6 text-center text-sm text-muted-foreground">No playoff games on record for {season}.</p>;
  const br = s.bracket;
  return (
    <>
      <section className="panel mb-4 p-4">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Championship bracket</h3>
          <span className="text-[11px] text-muted-foreground">{br.size} teams{s.live && !br.champion ? " · in progress" : ""}</span>
        </div>
        <BracketBoard rounds={br.rounds} champion={br.champion} name={name} first={firstColumn(br)} />
        <p className="mt-2 text-[11px] text-muted-foreground">Swipe sideways for later rounds. Tap a game for its box score.</p>
      </section>
      {br.consolation.length > 0 && (
        <section className="panel mb-4 p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Consolation bracket</h3>
          <BracketBoard rounds={br.consolation} champion={null} name={name} first={br.consolation[0]!.games.map((g) => ({ kind: "game", g }))} />
        </section>
      )}
    </>
  );
}

// ---------- Standings ----------

export function StandingsView({ data, season }: { data: Lore; season: number }) {
  const s = useSeason(data, season);
  const st = data.seasons.find((x) => x.season === season)?.standings ?? [];
  const name = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "Team";
  const [by, setBy] = useState<"finish" | "record" | "luck">("finish");
  if (!s || !st.length) return null;
  const fin = new Map(s.finishes.map((f) => [f.team, f]));
  const ap = new Map(s.allPlay.map((r) => [r.team, r]));
  const rows = [...st].sort((a, b) => {
    if (by === "luck") return (ap.get(b.team)?.luck ?? 0) - (ap.get(a.team)?.luck ?? 0);
    if (by === "finish") return (fin.get(a.team)?.place ?? 999) - (fin.get(b.team)?.place ?? 999) || (fin.get(a.team)?.seed ?? 99) - (fin.get(b.team)?.seed ?? 99);
    return 0;
  });
  return (
    <section className="panel mb-4 overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Final standings</h3>
        <div className="flex gap-1">
          {(["finish", "record", "luck"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setBy(k)} className={`min-h-7 rounded-full px-2.5 text-[11px] font-semibold ${by === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {k === "finish" ? "Finish" : k === "record" ? "Record" : "Luck"}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.2rem_3.6rem_3.2rem] items-center gap-x-1.5 px-3 py-1.5 text-[10px] font-bold uppercase text-muted-foreground">
        <span>Sd</span><span>Team</span><span className="text-right">W–L</span><span className="text-right">PF</span><span className="text-right">Luck</span>
      </div>
      {rows.map((r) => {
        const f = fin.get(r.team);
        const a = ap.get(r.team);
        return (
          <div key={r.team} className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.2rem_3.6rem_3.2rem] items-center gap-x-1.5 border-t border-border/50 px-3 py-2">
            <span className="text-[11px] font-bold text-muted-foreground">{f?.seed ?? ""}</span>
            <span className="min-w-0">
              <span className="block truncate text-[13px]"><TeamLink id={r.team} name={name(r.team)} /></span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1">
                {f && <FinishBadge kind={f.kind} label={f.label} small />}
                {a && <span className="text-[10px] text-muted-foreground">all-play {a.w}–{a.l}{a.highs ? ` · ${a.highs} top score${a.highs === 1 ? "" : "s"}` : ""}</span>}
              </span>
            </span>
            <span className="num text-right text-[12px] tabular-nums">{r.w}–{r.l}{r.t ? `–${r.t}` : ""}</span>
            <span className="num text-right text-[12px] tabular-nums">{r.pf.toFixed(1)}</span>
            <span className={`num text-right text-[12px] font-semibold tabular-nums ${a && a.luck >= 1 ? "text-success" : a && a.luck <= -1 ? "text-destructive" : "text-muted-foreground"}`}>
              {a ? `${a.luck > 0 ? "+" : ""}${a.luck.toFixed(1)}` : "—"}
            </span>
          </div>
        );
      })}
      <p className="border-t border-border/50 px-3 py-2 text-[11px] text-muted-foreground">
        All-play: your record if you'd played every team every week. Luck: real wins minus what that record says you earned.
      </p>
    </section>
  );
}

// ---------- Weeks ----------

export function WeeksView({ data, season }: { data: Lore; season: number }) {
  const s = useSeason(data, season);
  const name = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "Team";
  const weeks = s?.weeks ?? [];
  const [pick, setPick] = useState<number | null>(null);
  const week = weeks.find((w) => w.week === pick) ?? weeks.at(-1);
  if (!week) return null;
  const high = Math.max(...week.games.flatMap((g) => [g.homePts, g.awayPts]));
  return (
    <>
      <div className="-mx-1 no-scrollbar mb-3 flex gap-1.5 overflow-x-auto overscroll-x-contain px-1 pb-1 [touch-action:pan-x_pan-y]" data-no-swipe-back>
        {weeks.map((w) => (
          <button
            key={w.week}
            type="button"
            onClick={() => setPick(w.week)}
            className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold ${w.week === week.week ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}
          >
            {w.playoff ? `P${w.week}` : `W${w.week}`}
          </button>
        ))}
      </div>
      <section className="panel mb-4 overflow-hidden">
        <h3 className="border-b border-border px-3 py-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          Week {week.week}{week.playoff ? " · Playoffs" : ""}
        </h3>
        {week.games.map((g) => {
          const hw = g.homePts > g.awayPts, aw = g.awayPts > g.homePts;
          const tag = g.consolation ? (g.round ?? "Consolation") : g.playoff ? (g.round ?? "Playoffs") : null;
          return (
            <GameLink key={g.id} game={g} className="block border-t border-border/50 px-3 py-2 first:border-0 active:bg-surface-2">
              {tag && <span className="mb-1 block text-[9px] font-bold uppercase tracking-widest text-muted-foreground">{tag}</span>}
              <span className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 text-[13px]">
                <span className={`truncate ${hw ? "font-bold" : "text-muted-foreground"}`}>{name(g.homeId)}</span>
                <span className={`num text-right tabular-nums ${hw ? "font-bold" : "text-muted-foreground"} ${g.homePts === high ? "text-primary" : ""}`}>{g.homePts.toFixed(1)}</span>
                <span className={`truncate ${aw ? "font-bold" : "text-muted-foreground"}`}>{name(g.awayId)}</span>
                <span className={`num text-right tabular-nums ${aw ? "font-bold" : "text-muted-foreground"} ${g.awayPts === high ? "text-primary" : ""}`}>{g.awayPts.toFixed(1)}</span>
              </span>
            </GameLink>
          );
        })}
        <p className="border-t border-border/50 px-3 py-2 text-[11px] text-muted-foreground">Gold = the week's top score.</p>
      </section>
    </>
  );
}

// ---------- Recap ----------

export function RecapView({ data, season }: { data: Lore; season: number }) {
  const s = useSeason(data, season);
  const name = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "Team";
  const lines = useMemo(() => (data ? seasonRecap(data.games, season, name, seasonInProgress(data.games, season)) : []), [data, season]);
  const sx = data.seasons.find((x) => x.season === season);
  if (!s || !sx) return null;
  const champ = s.bracket?.champion ?? null;
  const champRow = champ ? sx.standings.find((r) => r.team === champ) : null;
  const champSeed = champ ? s.finishes.find((f) => f.team === champ)?.seed : null;
  return (
    <>
      <section className="panel mb-4 overflow-hidden">
        <div className="flex items-center gap-3 bg-primary/10 p-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/20 text-primary"><Trophy className="h-7 w-7" aria-hidden /></div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{season} Champion</p>
            <p className="truncate text-xl font-black">{champ ? <TeamLink id={champ} name={name(champ)} /> : s.live ? "Still being decided" : "Not on record"}</p>
            {champ && (
              <p className="text-xs text-muted-foreground">
                {champRow ? `${champRow.w}–${champRow.l}${champRow.t ? `–${champRow.t}` : ""} · ` : ""}{champSeed ? `${champSeed} seed` : ""}{s.bracket?.runnerUp ? ` · beat ${name(s.bracket.runnerUp)} in the final` : ""}
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-border/60 border-t border-border/60 text-center">
          {[
            ["Runner-up", s.bracket?.runnerUp],
            ["Reg. season #1", sx.trophies.regTop],
            ["Last place", sx.trophies.last],
          ].map(([k, id]) => (
            <div key={k} className="min-w-0 px-2 py-2.5">
              <p className="text-[10px] text-muted-foreground">{k}</p>
              <p className="truncate text-[12px] font-bold">{id ? name(id) : "—"}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="mb-4 space-y-2">
        {lines.map((l) => {
          const body = (
            <>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{l.title}</p>
              <p className="mt-0.5 text-[13px] leading-snug">{l.text}</p>
            </>
          );
          if (l.game) return <GameLink key={l.key} game={l.game} className="panel block p-3 active:bg-surface-2">{body}</GameLink>;
          if (l.team) return <Link key={l.key} to="/history/manager/$franchise" params={{ franchise: l.team }} className="panel block p-3 active:bg-surface-2">{body}</Link>;
          return <div key={l.key} className="panel p-3">{body}</div>;
        })}
      </div>
    </>
  );
}
