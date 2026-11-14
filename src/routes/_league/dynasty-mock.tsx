import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, Search, Settings2, Zap } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { RoundsStepper } from "@/components/league/clock-picker";
import { LoadingLine } from "@/components/loading";
import { useActiveLeague } from "@/lib/active-league";
import { cn } from "@/lib/utils";
import { minDraftRounds, type SlotDef } from "@/lib/league-settings";
import { dynastyMockBoardQuery } from "@/lib/dynasty-mock.functions";
import {
  aiDynastyPick,
  assignStrategies,
  bestLineup,
  draftablePositions,
  gradeDraft,
  roundOf,
  slotPicks,
  snakeSlot,
  STRATEGY_LABELS,
  type DynastyMockPlayer,
  type MockStrategy,
} from "@/lib/dynasty-mock";

export const Route = createFileRoute("/_league/dynasty-mock")({
  head: () => ({
    meta: [
      { title: "Dynasty Mock Draft — BB Sports" },
      { name: "description", content: "Mock a dynasty startup draft off the live dynasty rankings against AI managers who draft to win now, balanced or young." },
      { property: "og:title", content: "Dynasty Mock Draft — BB Sports" },
      { property: "og:description", content: "Practice your dynasty startup with up-to-date dynasty rankings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DynastyMockPage,
});

/** Lineup used when you mock without a league: a common dynasty setup (no K/DEF). */
function customSlots(superflex: boolean, bench: number): SlotDef[] {
  return [
    { slot: "QB", count: 1 },
    { slot: "RB", count: 2 },
    { slot: "WR", count: 3 },
    { slot: "TE", count: 1 },
    { slot: "FLEX", count: 2 },
    ...(superflex ? [{ slot: "SUPERFLEX", count: 1 }] : []),
    { slot: "BN", count: bench },
  ];
}

type Speed = "instant" | "fast" | "normal";
const SPEED_MS: Record<Speed, number> = { instant: 0, fast: 250, normal: 900 };

interface Config {
  teamCount: number;
  rounds: number;
  slots: SlotDef[];
  mySlot: number;
  speed: Speed;
  teamNames: string[];
}

interface Pick {
  overall: number;
  slot: number;
  player: DynastyMockPlayer;
  mine: boolean;
}

interface Draft {
  config: Config;
  picks: Pick[];
  taken: Set<string>;
  strategies: MockStrategy[];
  personality: number[];
}

function timeAgo(iso: string | null) {
  if (!iso) return "unknown";
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 48 ? `${hrs} hr${hrs === 1 ? "" : "s"} ago` : `${Math.round(hrs / 24)} days ago`;
}

const chip = (on: boolean) =>
  cn("h-9 shrink-0 rounded-full border px-3 text-xs font-semibold", on ? "border-dynasty bg-dynasty/15 text-dynasty" : "border-border bg-surface-2 text-muted-foreground");

function ordinal(n: number) {
  const t = n % 100;
  const suffix = t >= 11 && t <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

function gradeTone(g: string) {
  return g.startsWith("A") ? "text-success" : g.startsWith("B") ? "text-dynasty" : g.startsWith("D") ? "text-destructive" : "text-foreground";
}

function DynastyMockPage() {
  const { leagues, activeLeagueId } = useActiveLeague();
  const footballLeagues = useMemo(
    () => leagues.filter((l) => (l.sport ?? "nfl") === "nfl").sort((a, b) => Number(!!b.isDynasty) - Number(!!a.isDynasty)),
    [leagues],
  );
  const defaultSource = useMemo(() => {
    const active = footballLeagues.find((l) => l.id === activeLeagueId && l.isDynasty);
    return active?.id ?? footballLeagues.find((l) => l.isDynasty)?.id ?? "custom";
  }, [footballLeagues, activeLeagueId]);
  const [source, setSource] = useState<string | null>(null);
  const src = source ?? defaultSource;
  const leagueId = src === "custom" ? null : src;

  // Custom setup
  const [superflex, setSuperflex] = useState(true);
  const [teams, setTeams] = useState(12);
  const [bench, setBench] = useState(10);
  const [rounds, setRounds] = useState<number | null>(null);
  const [mySlot, setMySlot] = useState<number | null>(null);
  const [speed, setSpeed] = useState<Speed>("fast");
  const [draft, setDraft] = useState<Draft | null>(null);

  const board = useQuery(dynastyMockBoardQuery(leagueId, superflex));
  const league = board.data?.league ?? null;

  const slots = league ? league.slots : customSlots(superflex, bench);
  const teamCount = league ? league.teamCount : teams;
  const minRounds = minDraftRounds(slots);
  const roundCount = Math.max(minRounds, rounds ?? league?.rounds ?? minRounds);
  const myDefault = league?.myTeamId ? Math.max(1, league.teams.findIndex((t) => t.id === league.myTeamId) + 1) : 1;
  const slot = Math.min(teamCount, mySlot ?? myDefault);

  // A new board source resets choices that came from the old one.
  useEffect(() => { setRounds(null); setMySlot(null); }, [leagueId]);

  const start = () => {
    const names = Array.from({ length: teamCount }, (_, i) => league?.teams[i]?.name ?? `Team ${i + 1}`);
    names[slot - 1] = "You";
    setDraft({
      config: { teamCount, rounds: roundCount, slots, mySlot: slot, speed, teamNames: names },
      picks: [],
      taken: new Set(),
      strategies: assignStrategies(teamCount),
      personality: Array.from({ length: teamCount }, () => 0.85 + Math.random() * 0.45),
    });
  };

  if (draft && board.data) {
    return <DraftRoom draft={draft} setDraft={setDraft} players={board.data.players} onExit={() => setDraft(null)} onAgain={start} />;
  }

  const players = board.data?.players.length ?? 0;
  return (
    <>
      <PageHeader eyebrow="Dynasty" title="Dynasty Mock Draft" description="Mock a startup draft off the live dynasty rankings." />
      <div className="space-y-4">
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="border-b border-border bg-gradient-to-r from-dynasty/10 to-transparent px-4 py-3">
            <h2 className="font-display text-base font-black uppercase tracking-wide">Board</h2>
            <p className="text-[11px] text-muted-foreground">Pick a league to use its scoring, lineup and size, or set your own.</p>
          </div>
          <div className="space-y-3 px-4 py-3">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {footballLeagues.map((l) => (
                <button key={l.id} type="button" className={chip(src === l.id)} onClick={() => setSource(l.id)}>
                  {l.isDynasty ? "👑 " : ""}{l.name}
                </button>
              ))}
              <button type="button" className={chip(src === "custom")} onClick={() => setSource("custom")}>Custom</button>
            </div>
            {board.isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading dynasty rankings…</LoadingLine>}
            {board.error && <p className="text-sm text-destructive">{(board.error as Error).message}</p>}
            {board.data && (
              <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-[11px] text-muted-foreground">
                {players} players from the dynasty rankings{league ? `, scored for ${league.name}` : board.data.superflex ? ", superflex values" : ", 1QB values"}. Trade-market values updated {timeAgo(board.data.valuesUpdatedAt)}.
              </p>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="border-b border-border bg-gradient-to-r from-dynasty/10 to-transparent px-4 py-3">
            <h2 className="font-display text-base font-black uppercase tracking-wide">Setup</h2>
            <p className="text-[11px] text-muted-foreground">
              {league ? `${league.teamCount} teams · ${slots.filter((s) => !["BN", "IR", "IL", "TAXI"].includes(s.slot)).map((s) => (s.count > 1 ? `${s.slot}×${s.count}` : s.slot)).join(", ")} · ${slots.find((s) => s.slot === "BN")?.count ?? 0} bench` : "Your own league size and lineup."}
            </p>
          </div>
          <div className="space-y-3 px-4 py-3">
            {!league && (
              <>
                <Row label="Teams">
                  <div className="flex gap-1.5">{[8, 10, 12, 14].map((n) => <button key={n} type="button" className={chip(teams === n)} onClick={() => setTeams(n)}>{n}</button>)}</div>
                </Row>
                <Row label="QB format">
                  <div className="flex gap-1.5">
                    <button type="button" className={chip(!superflex)} onClick={() => setSuperflex(false)}>1QB</button>
                    <button type="button" className={chip(superflex)} onClick={() => setSuperflex(true)}>Superflex</button>
                  </div>
                </Row>
                <Row label="Bench spots">
                  <RoundsStepper min={4} max={20} value={bench} onChange={setBench} />
                </Row>
              </>
            )}
            <Row label="Rounds" hint={`At least ${minRounds}: one per starter and bench spot.`}>
              <RoundsStepper min={minRounds} max={40} value={roundCount} onChange={setRounds} />
            </Row>
            <div className="space-y-1.5">
              <p className="text-sm">Your pick</p>
              <div className="grid grid-cols-6 gap-1.5">
                {Array.from({ length: teamCount }, (_, i) => i + 1).map((n) => (
                  <button key={n} type="button" className={cn(chip(slot === n), "px-0")} onClick={() => setMySlot(n)}>{n}</button>
                ))}
              </div>
              {league?.myTeamId && <p className="text-[11px] text-muted-foreground">Starts on your team's spot in {league.name}'s draft order.</p>}
            </div>
            <Row label="AI pick speed">
              <div className="flex gap-1.5">
                {(["normal", "fast", "instant"] as Speed[]).map((s) => <button key={s} type="button" className={chip(speed === s)} onClick={() => setSpeed(s)}>{s === "normal" ? "Normal" : s === "fast" ? "Fast" : "Instant"}</button>)}
              </div>
            </Row>
            <p className="text-[11px] text-muted-foreground">AI managers each draft one of three ways: win now (proven players in their prime), balanced (by the board) or youth movement (24 and under).</p>
            <button type="button" disabled={!board.data || players === 0} onClick={start} className="h-12 w-full rounded-xl bg-dynasty text-sm font-black uppercase tracking-wide text-background disabled:opacity-50">
              Start mock · {teamCount} teams · {roundCount} rounds
            </button>
          </div>
        </section>
        <Link to="/dynasty-rankings" className="block text-center text-xs font-semibold text-dynasty">See the full dynasty rankings</Link>
      </div>
    </>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="min-w-0">
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground">{hint}</span>}
      </span>
      <span className="shrink-0">{children}</span>
    </div>
  );
}

function PlayerRow({ p, onDraft, disabled }: { p: DynastyMockPlayer; onDraft?: () => void; disabled?: boolean }) {
  return (
    <li className="flex items-center gap-2.5 px-3 py-2">
      <span className="w-8 text-right text-sm font-bold tabular-nums">{p.rank}</span>
      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
        {p.headshot && <img src={p.headshot} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{p.name}</span>
          {p.rookie && <span className="shrink-0 rounded bg-dynasty/15 px-1 text-[9px] font-black uppercase text-dynasty">Rookie</span>}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground">{p.position} · {p.team ?? "FA"} · {p.age ? `age ${p.age}` : "age —"}</span>
      </span>
      {onDraft ? (
        <button type="button" disabled={disabled} onClick={onDraft} className="h-9 shrink-0 rounded-lg bg-dynasty px-3 text-xs font-black uppercase text-background disabled:opacity-40">Draft</button>
      ) : (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{p.score.toFixed(1)}</span>
      )}
    </li>
  );
}

function DraftRoom({ draft, setDraft, players, onExit, onAgain }: { draft: Draft; setDraft: (d: Draft) => void; players: DynastyMockPlayer[]; onExit: () => void; onAgain: () => void }) {
  const { config } = draft;
  const total = config.teamCount * config.rounds;
  const allowed = useMemo(() => draftablePositions(config.slots), [config.slots]);
  const pool = useMemo(() => players.filter((p) => allowed.has(p.position)), [players, allowed]);
  const available = useMemo(() => pool.filter((p) => !draft.taken.has(p.id)), [pool, draft.taken]);
  const overall = draft.picks.length + 1;
  const done = overall > total || available.length === 0;
  const onClock = done ? 0 : snakeSlot(overall, config.teamCount);
  const myTurn = !done && onClock === config.mySlot;
  const [tab, setTab] = useState<"board" | "team" | "picks">("board");
  const [pos, setPos] = useState("ALL");
  const [q, setQ] = useState("");
  const [rookiesOnly, setRookiesOnly] = useState(false);
  const [auto, setAuto] = useState(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const rosterOf = (d: Draft, s: number) => d.picks.filter((x) => x.slot === s).map((x) => x.player);

  const apply = (d: Draft, player: DynastyMockPlayer): Draft => {
    const o = d.picks.length + 1;
    const s = snakeSlot(o, d.config.teamCount);
    const taken = new Set(d.taken);
    taken.add(player.id);
    return { ...d, picks: [...d.picks, { overall: o, slot: s, player, mine: s === d.config.mySlot }], taken };
  };

  const aiChoose = (d: Draft): DynastyMockPlayer | null => {
    const o = d.picks.length + 1;
    const s = snakeSlot(o, d.config.teamCount);
    const roster = rosterOf(d, s);
    const left = pool.filter((p) => !d.taken.has(p.id));
    const mine = s === d.config.mySlot;
    return aiDynastyPick(left, roster, {
      round: roundOf(o, d.config.teamCount),
      rounds: d.config.rounds,
      slots: d.config.slots,
      strategy: mine ? "balanced" : d.strategies[s - 1]!,
      personality: mine ? 0.8 : d.personality[s - 1]!,
      picksLeft: d.config.rounds - roster.length,
    });
  };

  // AI picks (and yours when auto-draft is on). Instant runs to your next pick in one go.
  useEffect(() => {
    if (done || (myTurn && !auto)) return;
    const step = () => {
      let d = draftRef.current;
      do {
        const p = aiChoose(d);
        if (!p) break;
        d = apply(d, p);
        const next = d.picks.length + 1;
        if (next > total) break;
        if (snakeSlot(next, d.config.teamCount) === d.config.mySlot && !auto) break;
      } while (config.speed === "instant");
      setDraft(d);
    };
    const t = setTimeout(step, config.speed === "instant" ? 0 : SPEED_MS[config.speed]);
    return () => clearTimeout(t);
  }, [draft.picks.length, myTurn, done, auto]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (myTurn) setTab("board"); }, [myTurn]);

  const myPicks = rosterOf(draft, config.mySlot);
  const myUpcoming = slotPicks(config.mySlot, config.teamCount, config.rounds).filter((o) => o >= overall);
  const untilMine = myUpcoming[0] ? myUpcoming[0] - overall : null;
  const positions = ["ALL", "QB", "RB", "WR", "TE", ...(allowed.has("K") ? ["K"] : []), ...(allowed.has("DEF") ? ["DEF"] : [])];
  const shown = available
    .filter((p) => (pos === "ALL" || p.position === pos) && (!rookiesOnly || p.rookie) && (!q || p.name.toLowerCase().includes(q.toLowerCase())))
    .slice(0, 150);
  const posCount = (list: DynastyMockPlayer[], p: string) => list.filter((x) => x.position === p).length;

  if (done) {
    const grades = gradeDraft(Array.from({ length: config.teamCount }, (_, i) => ({ slot: i + 1, picks: rosterOf(draft, i + 1) })), config.slots);
    const mine = grades.find((g) => g.slot === config.mySlot)!;
    const { rows, bench } = bestLineup(myPicks, config.slots);
    return (
      <>
        <PageHeader eyebrow="Dynasty" title="Mock Results" description={`${config.teamCount} teams · ${config.rounds} rounds`} />
        <div className="space-y-4">
          <section className="rounded-2xl border border-dynasty/40 bg-gradient-to-b from-dynasty/15 to-card p-4 text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Your draft</p>
            <p className={cn("font-display text-6xl font-black", gradeTone(mine.grade))}>{mine.grade}</p>
            <p className="text-sm">{mine.place === 1 ? "Best roster in the draft" : `${ordinal(mine.place)} best of ${config.teamCount}`}</p>
            <p className="text-[11px] text-muted-foreground">Starters value {mine.starterValue} · whole roster {mine.totalValue}{mine.starterAge ? ` · starters average age ${mine.starterAge}` : ""}</p>
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <h2 className="border-b border-border px-4 py-2.5 font-display text-base font-black uppercase tracking-wide">Your lineup</h2>
            <ul className="divide-y divide-border">
              {rows.map((r, i) => (
                <li key={i} className="flex items-center gap-2.5 px-3 py-2">
                  <span className="w-10 text-[11px] font-bold text-dynasty">{r.slot}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{r.player ? r.player.name : <span className="text-destructive">Empty</span>}</span>
                  {r.player && <span className="text-[11px] text-muted-foreground">{r.player.position} · {r.player.age ? `age ${r.player.age}` : "—"}</span>}
                </li>
              ))}
            </ul>
            {bench.length > 0 && <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">Bench: {bench.map((p) => p.name).join(", ")}</p>}
          </section>

          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <h2 className="border-b border-border px-4 py-2.5 font-display text-base font-black uppercase tracking-wide">Every team</h2>
            <ol className="divide-y divide-border">
              {[...grades].sort((a, b) => a.place - b.place).map((g) => (
                <li key={g.slot} className={cn("flex items-center gap-3 px-3 py-2", g.slot === config.mySlot && "bg-dynasty/10")}>
                  <span className={cn("w-8 text-center font-display text-xl font-black", gradeTone(g.grade))}>{g.grade}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{config.teamNames[g.slot - 1]}</span>
                    <span className="block text-[11px] text-muted-foreground">Pick {g.slot} · {g.slot === config.mySlot ? "You" : STRATEGY_LABELS[draft.strategies[g.slot - 1]!]}{g.starterAge ? ` · age ${g.starterAge}` : ""}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{g.starterValue}</span>
                </li>
              ))}
            </ol>
            <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">Grades compare every team in this mock: 65% starting lineup value, 35% whole roster, from the dynasty rankings.</p>
          </section>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onAgain} className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-dynasty text-sm font-black uppercase text-background"><RotateCcw className="h-4 w-4" /> Mock again</button>
            <button type="button" onClick={onExit} className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-sm font-bold uppercase"><Settings2 className="h-4 w-4" /> Settings</button>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="space-y-3">
      <section className={cn("sticky top-0 z-10 rounded-2xl border p-3 backdrop-blur", myTurn ? "border-dynasty bg-dynasty/15" : "border-border bg-card/95")}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-dynasty">Round {roundOf(overall, config.teamCount)} · Pick {overall} of {total}</p>
            <p className="truncate font-display text-xl font-black uppercase">
              {myTurn ? "You're on the clock" : `${config.teamNames[onClock - 1]} picking…`}
            </p>
            {!myTurn && <p className="text-[11px] text-muted-foreground">{untilMine != null ? (untilMine === 0 ? "You're next" : `${untilMine} pick${untilMine === 1 ? "" : "s"} until you`) : "You're done picking"}{!myTurn ? ` · ${STRATEGY_LABELS[draft.strategies[onClock - 1]!]}` : ""}</p>}
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button type="button" onClick={() => setAuto((v) => !v)} className={cn(chip(auto), "flex items-center gap-1")} aria-pressed={auto}><Zap className="h-3.5 w-3.5" />Auto</button>
            <button type="button" onClick={onExit} className={chip(false)}>Quit</button>
          </div>
        </div>
        {draft.picks.length > 0 && (
          <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
            Last: {draft.picks[draft.picks.length - 1]!.player.name} ({draft.picks[draft.picks.length - 1]!.player.position}) to {config.teamNames[draft.picks[draft.picks.length - 1]!.slot - 1]}
          </p>
        )}
      </section>

      <div className="flex gap-1.5">
        {([["board", "Board"], ["team", `My team (${myPicks.length})`], ["picks", "Picks"]] as const).map(([k, label]) => (
          <button key={k} type="button" className={cn(chip(tab === k), "flex-1")} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {tab === "board" && (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players…" className="h-11 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-3 text-sm" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
            {positions.map((p) => <button key={p} type="button" className={chip(pos === p)} onClick={() => setPos(p)}>{p}{p !== "ALL" && myPicks.length ? ` · ${posCount(myPicks, p)}` : ""}</button>)}
            <button type="button" className={chip(rookiesOnly)} onClick={() => setRookiesOnly((v) => !v)}>Rookies</button>
          </div>
          <ol className="divide-y divide-border rounded-xl border border-border bg-card">
            {shown.map((p) => (
              <PlayerRow key={p.id} p={p} onDraft={myTurn && !auto ? () => setDraft(apply(draft, p)) : undefined} />
            ))}
            {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No players match.</li>}
          </ol>
        </>
      )}

      {tab === "team" && (() => {
        const { rows, bench } = bestLineup(myPicks, config.slots);
        return (
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <ul className="divide-y divide-border">
              {rows.map((r, i) => (
                <li key={i} className="flex items-center gap-2.5 px-3 py-2">
                  <span className="w-10 text-[11px] font-bold text-dynasty">{r.slot}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{r.player?.name ?? <span className="text-muted-foreground">Open</span>}</span>
                  {r.player && <span className="text-[11px] text-muted-foreground">{r.player.position} · {r.player.age ? `age ${r.player.age}` : "—"}</span>}
                </li>
              ))}
            </ul>
            <p className="border-t border-border px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Bench ({bench.length})</p>
            <ul className="divide-y divide-border">
              {bench.map((p) => (
                <li key={p.id} className="flex items-center gap-2.5 px-3 py-2">
                  <span className="w-10 text-[11px] font-bold text-muted-foreground">BN</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                  <span className="text-[11px] text-muted-foreground">{p.position} · {p.age ? `age ${p.age}` : "—"}</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })()}

      {tab === "picks" && (
        <ol className="divide-y divide-border rounded-xl border border-border bg-card">
          {[...draft.picks].reverse().map((x) => (
            <li key={x.overall} className={cn("flex items-center gap-2.5 px-3 py-2", x.mine && "bg-dynasty/10")}>
              <span className="w-12 text-[11px] font-bold tabular-nums text-muted-foreground">{roundOf(x.overall, config.teamCount)}.{String(((x.overall - 1) % config.teamCount) + 1).padStart(2, "0")}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{x.player.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{x.player.position} · rank {x.player.rank} · {config.teamNames[x.slot - 1]}</span>
              </span>
              {x.overall - x.player.rank >= config.teamCount && <span className="text-[10px] font-bold uppercase text-success">Value</span>}
              {x.player.rank - x.overall >= config.teamCount && <span className="text-[10px] font-bold uppercase text-destructive">Reach</span>}
            </li>
          ))}
          {draft.picks.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No picks yet.</li>}
        </ol>
      )}
    </div>
  );
}
