/**
 * Perfect Season (82-0 / 17-0 / 44-0). Setup → draft (jumbotron reveal, board,
 * chemistry meter) → the season played out on a ticker → result.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Lock, RefreshCw, Shuffle, Trophy } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { gamesHomeQuery } from "@/lib/games.functions";
import { SPORT_GAMES, playoffCut, playoffName, seasonLabel, type GameSport } from "@/lib/games/sports";
import { player, recordLine, row, teamSeason, type PackIndex } from "@/lib/games/pack";
import {
  applyAction,
  boardOptions,
  capBudget,
  finishRun,
  liveFeatures,
  PERFECT_MODES,
  replayRun,
  rowPrice,
  runPool,
  type PerfectAction,
  type PerfectConfig,
  type PerfectMode,
  type PerfectState,
} from "@/lib/games/perfect";
import { chemistry, overall, positionLabel } from "@/lib/games/ratings";
import { projectedRecord, type SimGame } from "@/lib/games/season";
import { modeUnlocked, unlocked } from "@/lib/games/rewards";
import { eraKeys } from "@/lib/games/pack";
import { searchPlayers } from "@/lib/games/knowledge";
import { Face, HelpButton, HowToPlay, confetti, flash, floater, sfx, slam, sportSurface, useHowTo, useShuffleFrames } from "./kit";
import { DoneToday, ModeSwitch, ResultPanel, useRun, useSaved, useSubmit, type RunMode } from "./run";
import { rowLabel, statLine, teamSeasonName } from "./stat-lines";

interface Saved {
  config: PerfectConfig | null;
  actions: PerfectAction[];
  phase: "setup" | "draft" | "season" | "result";
}

const surface = (sport: GameSport) => sportSurface(sport);

export function PerfectSeason({ index, sport, mode, variant }: { index: PackIndex; sport: GameSport; mode: RunMode; variant: string | undefined }) {
  const navigate = useNavigate();
  const [nonce, setNonce] = useState(0);
  const { info, error } = useRun(sport, "perfect", mode, mode === "daily" ? "daily" : (variant ?? "classic"), nonce);
  const howTo = useHowTo("perfect");
  const switchMode = (m: RunMode) => void navigate({ to: "/games/$sport/$game", params: { sport, game: "perfect" }, search: { mode: m, v: undefined }, replace: true });
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <ModeSwitch mode={mode} onMode={switchMode} />
        </div>
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="perfect" open={howTo.open} onClose={howTo.close} extra={<p className="text-[12px] g-dim">Ratings and records come from a model fitted on every real team-season. A sharp drafter goes unbeaten about once in {Math.round(1 / Math.max(0.001, index.pack.model.calibration.target || 1 / 150))} runs.</p>} />
      {error && <p className="g-panel-2 p-2 text-center text-[12px] g-dim">Offline: this run won't count. ({error})</p>}
      {!info ? null : info.done ? (
        <DoneToday line={info.done.line} onUnlimited={() => switchMode("unlimited")} />
      ) : (
        <Run key={info.key} index={index} sport={sport} mode={mode} info={info} onAgain={() => setNonce((n) => n + 1)} />
      )}
    </div>
  );
}

function Run({ index, sport, mode, info, onAgain }: { index: PackIndex; sport: GameSport; mode: RunMode; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: () => void }) {
  const { user } = useAuth();
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const level = home.data?.level ?? 1;
  const [saved, setSaved] = useSaved<Saved>(info.key, () => ({ config: null, actions: [], phase: "setup" }));
  const submit = useSubmit(index, info);

  // Daily skips setup.
  useEffect(() => {
    if (mode === "daily" && !saved.config) {
      setSaved({ config: { sport, seed: info.seed, mode: "daily", era: "all", playoffs: false }, actions: [], phase: "draft" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const state = useMemo(() => {
    if (!saved.config) return null;
    try {
      return replayRun(index, saved.config, saved.actions);
    } catch {
      return null;
    }
  }, [index, saved.config, saved.actions]);

  if (mode === "daily" && !saved.config) return null;
  if (!saved.config || saved.phase === "setup")
    return (
      <Setup
        index={index}
        sport={sport}
        level={level}
        onStart={(c) => {
          sfx("spin");
          setSaved({ config: { ...c, seed: info.seed, avoid: info.avoid, extraSkip: unlocked("extraSkip", level) }, actions: [], phase: "draft" });
        }}
      />
    );
  if (!state) {
    return (
      <div className="g-panel p-6 text-center">
        <p className="g-title text-3xl">That run didn't load</p>
        <button type="button" className="g-btn mt-3" onClick={() => setSaved({ config: null, actions: [], phase: "setup" })}>
          Start over
        </button>
      </div>
    );
  }
  if (saved.phase === "draft" && state.phase !== "done")
    return (
      <Draft
        index={index}
        sport={sport}
        state={state}
        onAction={(a) => {
          try {
            const next = applyAction(index, state, a);
            const finished = next.phase === "done";
            setSaved((p) => ({ ...p, actions: [...p.actions, a], phase: finished ? "season" : "draft" }));
          } catch (e) {
            sfx("buzz");
            throw e;
          }
        }}
      />
    );
  return (
    <SeasonAndResult
      index={index}
      sport={sport}
      state={state}
      phase={saved.phase === "result" ? "result" : "season"}
      onPhase={(p) => setSaved((s) => ({ ...s, phase: p }))}
      submit={submit}
      onSubmit={() => submit.mutate({ game: "perfect", config: saved.config!, actions: saved.actions })}
      onAgain={mode === "unlimited" ? onAgain : undefined}
    />
  );
}

// ---------------------------------------------------------------- setup

function Setup({ index, sport, level, onStart }: { index: PackIndex; sport: GameSport; level: number; onStart: (c: Omit<PerfectConfig, "seed">) => void }) {
  const [mode, setMode] = useState<PerfectMode>("classic");
  const [era, setEra] = useState("all");
  const [team, setTeam] = useState(0);
  const [season, setSeason] = useState(index.lastFull || 2020);
  const cfg = SPORT_GAMES[sport];
  const teams = useMemo(() => index.pack.teams.map((t, i) => ({ i, t })).sort((a, b) => a.t.n.localeCompare(b.t.n)), [index]);
  return (
    <div className="space-y-3 g-rise">
      <div className={`relative overflow-hidden rounded-[1.3rem] ${surface(sport)} p-4`}>
        <div className="g-jumbotron mx-auto flex h-28 max-w-[16rem] flex-col items-center justify-center">
          <span className="g-title text-6xl g-chrome">{cfg.perfectName}</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-[color:var(--g-ink)]/70">Then the playoffs</span>
        </div>
      </div>
      <div className="g-panel p-3">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Mode</p>
        <div className="grid grid-cols-2 gap-1.5">
          {PERFECT_MODES.filter((m) => m.key !== "daily").map((m) => {
            const open = modeUnlocked(m.key, level);
            return (
              <button
                key={m.key}
                type="button"
                disabled={!open}
                onClick={() => {
                  sfx("tap");
                  setMode(m.key);
                }}
                className={`rounded-xl p-2.5 text-left transition-transform active:scale-[.98] ${mode === m.key ? "g-panel-2 ring-2 ring-[color:var(--ga)]" : "g-panel-2"} ${open ? "" : "opacity-45"}`}
              >
                <span className="flex items-center gap-1 font-display text-lg leading-none">
                  {!open && <Lock className="h-3.5 w-3.5" />}
                  {m.label}
                </span>
                <span className="mt-1 block text-[11px] leading-snug g-dim">{open ? m.blurb : `Unlocks at Level ${m.level}`}</span>
              </button>
            );
          })}
        </div>
        {mode === "franchise" && (
          <select value={team} onChange={(e) => setTeam(Number(e.target.value))} className="mt-2 h-11 w-full rounded-xl g-panel-2 px-3 text-sm">
            {teams.map(({ i, t }) => (
              <option key={i} value={i}>
                {t.n}
              </option>
            ))}
          </select>
        )}
        {mode === "season" && (
          <select value={season} onChange={(e) => setSeason(Number(e.target.value))} className="mt-2 h-11 w-full rounded-xl g-panel-2 px-3 text-sm">
            {[...index.fullSeasons].reverse().map((s) => (
              <option key={s} value={s}>
                {seasonLabel(sport, s)}
              </option>
            ))}
          </select>
        )}
        {mode === "cap" && <p className="mt-2 text-[12px] g-accent">Cap: ${capBudget(sport)} for {cfg.slots.length} spots. Stars cost up to $50.</p>}
      </div>
      <div className="g-panel p-3">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Era</p>
        <div className="flex flex-wrap gap-1.5">
          {eraKeys(index).map((e) => (
            <button key={e} type="button" onClick={() => setEra(e)} className={`h-8 rounded-full px-3 text-[12px] font-extrabold uppercase tracking-wide ${era === e ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}>
              {e === "all" ? "All-time" : e}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] leading-snug g-dim">
          Win {playoffCut(sport)}+ and your team plays the playoffs against real playoff teams. Go {cfg.perfectName}, then sweep them all, for {playoffName(sport)}.
        </p>
      </div>
      <button
        type="button"
        className="g-btn w-full"
        onClick={() =>
          onStart({
            sport,
            mode,
            era,
            playoffs: false,
            ...(mode === "franchise" ? { team } : {}),
            ...(mode === "season" ? { season } : {}),
          })
        }
      >
        <Shuffle className="h-5 w-5" /> Spin it
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- draft

function Draft({ index, sport, state, onAction }: { index: PackIndex; sport: GameSport; state: PerfectState; onAction: (a: PerfectAction) => void }) {
  const cfg = SPORT_GAMES[sport];
  const [revealing, setRevealing] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  const [shake, setShake] = useState(false);
  const lastBoard = useRef(-2);
  useEffect(() => {
    if (state.board === lastBoard.current) return;
    lastBoard.current = state.board;
    setRevealing(true);
    setPicked(null);
    sfx("spin");
    const t = setTimeout(() => {
      setRevealing(false);
      sfx("lock");
    }, 1150);
    return () => clearTimeout(t);
  }, [state.board]);
  const decoys = useMemo(() => {
    const out: number[] = [];
    for (let i = 0; i < 24; i++) out.push((state.board * 7 + i * 131) % index.pack.ts.length);
    return out;
  }, [index, state.board]);
  const frame = useShuffleFrames(decoys, revealing, 60);
  const options = useMemo(() => boardOptions(index, state), [index, state]);
  const knower = state.config.mode === "knower";
  const feats = useMemo(() => liveFeatures(index, state), [index, state]);
  const chem = useMemo(() => chemistry(index, feats), [index, feats]);
  const projection = useMemo(() => {
    if (!state.picks.length) return null;
    return projectedRecord(index, state.picks.map((p) => ({ slot: p.slot, row: p.row })), state.coach, runPool(index, state.config));
  }, [index, state]);
  const shown = revealing ? (frame ?? state.board) : state.board;
  const t = state.board >= 0 ? teamSeason(index, shown) : null;
  const color = t ? index.pack.teams[t.t]?.c : undefined;
  const coachPhase = state.phase === "coach";

  const act = (a: PerfectAction) => {
    try {
      onAction(a);
    } catch {
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
  };

  return (
    <div className="space-y-3">
      {/* Lineup */}
      <div className={`rounded-[1.3rem] ${surface(sport)} p-2.5`}>
        <div className={`grid gap-1.5 ${cfg.slots.length > 6 ? "grid-cols-4" : "grid-cols-3"}`}>
          {cfg.slots.map((s) => {
            const pick = state.picks.find((p) => p.slot === s.key);
            const r = pick ? row(index, pick.row) : null;
            return (
              <div key={s.key} className={`relative flex min-h-[4.6rem] flex-col items-center justify-center rounded-xl border p-1 text-center ${pick ? "border-[color:var(--g-ink)]/25 bg-[color:var(--g-shade)]/55 g-pop" : "border-dashed border-[color:var(--g-ink)]/35 bg-[color:var(--g-shade)]/25"}`}>
                <span className="absolute left-1.5 top-1 font-display text-[11px] text-[color:var(--g-ink)]/70">{s.label}</span>
                {pick && r ? (
                  <>
                    <Face index={index} p={r.p} color={index.pack.teams[teamSeason(index, r.ts).t]?.c} size={34} />
                    <span className="mt-0.5 line-clamp-1 text-[10px] font-bold leading-tight text-[color:var(--g-ink)]">{player(index, r.p).n.split(" ").slice(-1)[0]}</span>
                    <span className="font-display text-[12px] leading-none text-[color:var(--g-ink)]/80">{overall(index, pick.row)}</span>
                  </>
                ) : (
                  <span className="font-display text-xl text-[color:var(--g-ink)]/40">+</span>
                )}
              </div>
            );
          })}
        </div>
        {cfg.coach && (
          <div className="mt-1.5 flex items-center justify-between rounded-xl bg-[color:var(--g-shade)]/40 px-3 py-1.5 text-[12px] text-[color:var(--g-ink)]/85">
            <span className="font-display text-sm">Coach</span>
            <span>{state.coach || "Last spin"}</span>
          </div>
        )}
      </div>

      {/* Jumbotron */}
      <div className={`g-jumbotron relative overflow-hidden p-4 text-center ${shake ? "g-shake" : ""}`}>
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: color ?? "transparent" }} />
        <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-[color:var(--g-ink)]/60">
          {coachPhase ? "Coach spin" : `Spin ${state.picks.length + 1} of ${cfg.slots.length}`}
          {state.config.mode === "cap" && ` · $${state.budget} left`}
        </p>
        {t && (
          <>
            <p className={`g-title mt-1 text-[2.3rem] leading-none ${revealing ? "text-[color:var(--g-ink)]/70 g-flicker" : "g-chrome g-pop"}`}>{seasonLabel(sport, t.s)}</p>
            <p className={`font-display text-2xl leading-tight ${revealing ? "text-[color:var(--g-ink)]/60" : "text-[color:var(--g-ink)]"}`}>{t.n}</p>
            {!revealing && (
              <p className="mt-1 text-[12px] text-[color:var(--g-ink)]/70 g-rise">
                {recordLine(t)}
                {t.po === 4 ? " · Champions" : t.po === 3 ? " · Lost the final" : t.po >= 1 ? " · Playoffs" : ""}
              </p>
            )}
          </>
        )}
        {coachPhase && !revealing && (
          <div className="mt-3 g-rise">
            <p className="g-title text-3xl g-accent">{state.coach}</p>
            <button type="button" className="g-btn mt-3 w-full" onClick={() => act({ t: "coach" })}>
              Take the coach
            </button>
          </div>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" className="g-btn-ghost" disabled={revealing || state.skipsTeam <= 0} onClick={() => act({ t: "skipTeam" })}>
            <RefreshCw className="h-4 w-4" /> New team ({state.skipsTeam})
          </button>
          <button type="button" className="g-btn-ghost" disabled={revealing || state.skipsSeason <= 0} onClick={() => act({ t: "skipSeason" })}>
            <RefreshCw className="h-4 w-4" /> New season ({state.skipsSeason})
          </button>
        </div>
      </div>

      {/* Board */}
      {!coachPhase && !revealing && (knower ? <KnowerBoard index={index} options={options} onPick={(rowIdx, slot) => act({ t: "pick", row: rowIdx, slot })} /> : (
        <div className="space-y-1.5">
          {options.length === 0 && <p className="g-panel-2 p-3 text-center text-sm g-dim">Nobody here fits an open spot. Use a re-spin.</p>}
          {[...options]
            .sort((a, b) => overall(index, b.row) - overall(index, a.row))
            .map((o, i) => {
              const r = row(index, o.row);
              const pl = player(index, r.p);
              const open = picked === o.row;
              const price = state.config.mode === "cap" ? rowPrice(index, o.row) : 0;
              return (
                <div key={o.row} className={`g-panel-2 overflow-hidden g-rise ${open ? "ring-2 ring-[color:var(--ga)]" : ""}`} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
                  <button
                    type="button"
                    onClick={() => {
                      sfx("tap");
                      if (o.slots.length === 1 && open) act({ t: "pick", row: o.row, slot: o.slots[0]! });
                      else setPicked(open ? null : o.row);
                    }}
                    className="flex w-full items-center gap-2.5 p-2 text-left"
                  >
                    <Face index={index} p={r.p} color={color} size={42} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold">{pl.n}</span>
                      <span className="block truncate text-[11px] g-dim">
                        {positionLabel(index, o.row)} · {statLine(index, o.row)}
                      </span>
                    </span>
                    {price > 0 && <span className="font-display text-lg g-accent-2">${price}</span>}
                    <span className="flex h-10 w-10 flex-col items-center justify-center rounded-lg bg-[color:var(--g-shade)]/35">
                      <span className="font-display text-xl leading-none">{overall(index, o.row)}</span>
                      <span className="text-[8px] font-bold uppercase g-dim">OVR</span>
                    </span>
                  </button>
                  {open && (
                    <div className="flex flex-wrap gap-1.5 border-t border-[color:var(--g-line)] p-2 g-rise">
                      {o.slots.map((slot) => (
                        <button key={slot} type="button" className="g-btn !min-h-10 flex-1 !text-lg" disabled={price > 0 && price > state.budget} onClick={() => act({ t: "pick", row: o.row, slot })}>
                          Lock in · {cfg.slots.find((s) => s.key === slot)?.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      ))}

      {/* Chemistry */}
      <div className="g-panel p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Chemistry</p>
          {projection && (
            <p className="font-display text-xl">
              Pace <span className="g-accent">{projection.wins}-{projection.losses}</span>
            </p>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
          {chem.map((c) => (
            <div key={c.key}>
              <div className="flex justify-between text-[11px] font-bold">
                <span>{c.label}</span>
                <span className="g-dim">{Math.round(c.fill * 100)}</span>
              </div>
              <div className="g-bar mt-0.5">
                <i style={{ width: `${Math.round(c.fill * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] g-dim">Bars fill against the best real teams. Past that, more of the same helps less.</p>
      </div>
    </div>
  );
}

function KnowerBoard({ index, options, onPick }: { index: PackIndex; options: Array<{ row: number; slots: string[] }>; onPick: (row: number, slot: string) => void }) {
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ row: number; slots: string[] } | null>(null);
  const [miss, setMiss] = useState(false);
  const hits = text.length >= 2 ? searchPlayers(index, text, 6) : [];
  const tryPick = (p: number) => {
    const o = options.find((x) => row(index, x.row).p === p);
    if (!o) {
      sfx("buzz");
      setMiss(true);
      setTimeout(() => setMiss(false), 450);
      return;
    }
    sfx("lock");
    setFound(o);
  };
  return (
    <div className={`g-panel p-3 ${miss ? "g-shake" : ""}`}>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Ball Knower: name someone on this roster</p>
      {found ? (
        <div className="mt-2 g-rise">
          <p className="g-title text-3xl g-accent">{player(index, row(index, found.row).p).n}</p>
          <p className="text-[12px] g-dim">{statLine(index, found.row)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {found.slots.map((slot) => (
              <button key={slot} type="button" className="g-btn !min-h-10 flex-1 !text-lg" onClick={() => onPick(found.row, slot)}>
                Lock in · {slot}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a player" className="mt-2 h-12 w-full rounded-xl g-panel-2 px-3 text-base outline-none focus:ring-2 focus:ring-[color:var(--ga)]" />
          <ul className="mt-1.5 space-y-1">
            {hits.map((h) => (
              <li key={h.p}>
                <button type="button" onClick={() => tryPick(h.p)} className="flex w-full items-center justify-between rounded-lg g-panel-2 px-3 py-2 text-left text-sm">
                  <span className="font-bold">{h.name}</span>
                  <span className="text-[11px] g-dim">{h.detail}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] g-dim">{options.length} players on this roster fit an open spot.</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- season + result

function SeasonAndResult({
  index,
  sport,
  state,
  phase,
  onPhase,
  submit,
  onSubmit,
  onAgain,
}: {
  index: PackIndex;
  sport: GameSport;
  state: PerfectState;
  phase: "season" | "result";
  onPhase: (p: "season" | "result") => void;
  submit: ReturnType<typeof useSubmit>;
  onSubmit: () => void;
  onAgain: (() => void) | undefined;
}) {
  const cfg = SPORT_GAMES[sport];
  const result = useMemo(() => finishRun(index, state), [index, state]);
  const games = useMemo(() => [...result.season.games, ...(result.season.playoffs ?? []).flatMap((s) => s.games)], [result]);
  /** Playoff round of each played game (−1 for the regular season). */
  const roundOf = useMemo(() => [...result.season.games.map(() => -1), ...(result.season.playoffs ?? []).flatMap((s, k) => s.games.map(() => k))], [result]);
  const [i, setI] = useState(phase === "result" ? games.length : 0);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || submit.isPending || submit.data) return;
    sent.current = true;
    onSubmit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (i >= games.length) {
      if (phase !== "result") {
        const t = setTimeout(() => onPhase("result"), 500);
        return () => clearTimeout(t);
      }
      return;
    }
    // About four seconds for a whole season, whatever its length.
    const len = SPORT_GAMES[sport].seasonGames;
    const speed = Math.max(22, Math.min(230, Math.round(3600 / len)));
    const t = setTimeout(() => {
      const g = games[i];
      if (g && !g.win) sfx("lose");
      else if (i % (len <= 20 ? 1 : len <= 50 ? 2 : len <= 90 ? 4 : 8) === 0) sfx("tick");
      if (g) moment(i);
      setI((x) => x + 1);
    }, speed);
    return () => clearTimeout(t);
  }, [i, games, phase, onPhase, sport]);

  /** The beats of the run worth stopping on: still unbeaten a quarter, half and three quarters in, the streak
   * that ends, each playoff series, the title. Fired as game `k` lands (k counts from 0). */
  function moment(k: number) {
    const len = cfg.seasonGames;
    const g = games[k];
    if (!g) return;
    if (k < len) {
      const upTo = games.slice(0, k + 1);
      const losses = upTo.filter((x) => !x.win).length;
      const marks = [Math.round(len / 4), Math.round(len / 2), Math.round((len * 3) / 4)];
      if (g.win && losses === 0 && marks.includes(k + 1)) {
        sfx("milestone");
        slam(`${k + 1}-0`);
      }
      if (!g.win) {
        // The run it ended.
        let run = 0;
        for (let n = k - 1; n >= 0 && games[n]?.win; n--) run++;
        if (run >= Math.max(5, Math.round(len / 6))) {
          flash("bad");
          floater(losses === 1 ? "Perfect run over" : `${run}-game streak over`, null, "bad");
        }
      }
      if (k === len - 1 && losses === 0) {
        sfx("milestone");
        slam(cfg.perfectName);
        confetti(60);
      }
      return;
    }
    // Playoffs: the last game of each series says who went through.
    const r = roundOf[k];
    if (r == null || r < 0 || roundOf[k + 1] === r) return;
    const series = result.season.playoffs?.[r];
    if (!series) return;
    const champion = series.won && r === (result.season.playoffs?.length ?? 0) - 1 && result.season.champion;
    if (champion) {
      sfx("milestone");
      slam("Champions");
      confetti(90);
    } else if (series.won) {
      sfx("good", r + 2);
      floater(`${cfg.playoffRounds[r] ?? "Series"} won`, null, "good");
    } else {
      flash("bad");
      floater("Season over", null, "bad");
    }
  }

  const played = games.slice(0, i);
  const reg = played.slice(0, cfg.seasonGames);
  const w = reg.filter((g) => g.win).length;
  const l = reg.length - w;
  let streak = 0;
  for (let k = played.length - 1; k >= 0 && played[k]?.win; k--) streak++;
  const current: SimGame | undefined = games[Math.max(0, i - 1)];

  if (phase === "result" || i >= games.length) {
    const perfect = result.perfect;
    const roster = state.picks.map((p) => {
      const r = row(index, p.row);
      return { left: `${cfg.slots.find((s) => s.key === p.slot)?.label} · ${player(index, r.p).n}`, right: rowLabel(index, p.row) };
    });
    return (
      <ResultPanel
        game="perfect"
        sport={sport}
        title={`${cfg.perfectName} chase`}
        headline={result.record}
        sub={`${result.flawless ? "FLAWLESS. Unbeaten, then swept the playoffs." : perfect ? "PERFECT. Nobody beat you all season." : `Projected ${result.projected.wins}-${result.projected.losses} · best streak ${result.season.bestStreak}`} · ${result.playoffs}`}
        result={submit.data ?? null}
        win={perfect}
        onAgain={onAgain}
        againLabel="New draft"
        share={{
          kicker: `${cfg.label} ${state.config.mode === "daily" ? "Daily" : state.config.mode} · ${state.config.era === "all" ? "All-time" : state.config.era}`,
          title: result.flawless ? `${playoffName(sport)}!` : perfect ? `${cfg.perfectName}!` : `${cfg.perfectName} chase`,
          headline: result.record,
          sub: `${result.playoffs}${state.coach ? ` · Coach ${state.coach}` : ""}`,
          lines: roster,
        }}
      >
        <div className="g-panel p-3">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Your roster</p>
          <ul className="space-y-1.5">
            {state.picks.map((p) => {
              const r = row(index, p.row);
              return (
                <li key={p.slot} className="flex items-center gap-2">
                  <span className="w-10 font-display text-base g-accent">{cfg.slots.find((s) => s.key === p.slot)?.label}</span>
                  <Face index={index} p={r.p} color={index.pack.teams[teamSeason(index, r.ts).t]?.c} size={30} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{player(index, r.p).n}</span>
                  <span className="text-[11px] g-dim">{rowLabel(index, p.row)}</span>
                  <span className="w-8 text-right font-display text-lg">{overall(index, p.row)}</span>
                </li>
              );
            })}
          </ul>
          {!result.season.playoffs && <p className="mt-3 text-[13px] g-dim">Missed the playoffs: {playoffCut(sport)} wins gets you in.</p>}
          {result.season.playoffs && (
            <div className="mt-3 space-y-1">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Playoffs</p>
              {result.season.playoffs.map((s, k) => (
                <p key={k} className="flex justify-between gap-2 text-[13px]">
                  <span className="min-w-0">
                    <span className="block text-[10px] font-extrabold uppercase tracking-[0.15em] g-dim">{cfg.playoffRounds[k] ?? "Playoffs"}</span>
                    <span className="block truncate">vs {teamSeasonName(index, s.opp)}</span>
                  </span>
                  <span className={`font-display text-lg ${s.won ? "g-good" : "g-bad"}`}>
                    {s.won ? "W" : "L"} {s.wins}-{s.losses}
                  </span>
                </p>
              ))}
              {result.season.champion && (
                <p className="mt-1 flex items-center gap-1 font-display text-xl g-accent">
                  <Trophy className="h-5 w-5" /> Champions
                </p>
              )}
            </div>
          )}
        </div>
      </ResultPanel>
    );
  }

  return (
    <div className="space-y-3">
      <div className="g-jumbotron p-5 text-center">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-[color:var(--g-ink)]/60">{i > cfg.seasonGames ? (cfg.playoffRounds[roundOf[i - 1] ?? 0] ?? "Playoffs") : `Game ${Math.min(i, cfg.seasonGames)} of ${cfg.seasonGames}`}</p>
        <p className={`g-title mt-1 text-7xl leading-none ${l === 0 ? "g-chrome" : "text-[color:var(--g-ink)]"}`}>
          {w}-{l}
        </p>
        <p className="mt-1 font-display text-lg text-[color:var(--g-ink)]/80">
          {i > cfg.seasonGames
            ? (() => {
                const k = roundOf[i - 1] ?? 0;
                const sg = played.filter((_, n) => roundOf[n] === k);
                const sw = sg.filter((g) => g.win).length;
                return `Series ${sw}-${sg.length - sw}`;
              })()
            : streak > 2
              ? `${streak} straight`
              : "\u00a0"}
        </p>
        <div className="g-bar mx-auto mt-2 max-w-xs">
          <i style={{ width: `${(Math.min(i, games.length) / games.length) * 100}%` }} />
        </div>
      </div>
      {current && (
        <div key={i} className="g-panel-2 flex items-center justify-between p-3 g-rise">
          <span className="text-[13px]">
            {current.home ? "vs" : "@"} <span className="font-bold">{teamSeasonName(index, current.opp)}</span>{" "}
            <span className="g-dim">({recordLine(teamSeason(index, current.opp))})</span>
          </span>
          <span className={`font-display text-xl ${current.win ? "g-good" : "g-bad"}`}>
            {current.win ? "W" : "L"} {current.us}-{current.them}
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-1">
        {played.slice(-60).map((g, k) => (
          <span key={k} className={`h-2.5 w-2.5 rounded-sm ${g.win ? "bg-[color:var(--g-good)]" : "bg-[color:var(--g-bad)]"}`} />
        ))}
      </div>
      <button
        type="button"
        className="g-btn-ghost w-full"
        onClick={() => {
          setI(games.length);
          if (result.perfect) confetti();
        }}
      >
        Skip to the end
      </button>
      <p className="text-center text-[11px] g-dim">Projected {result.projected.wins}-{result.projected.losses} from roster strength.</p>
    </div>
  );
}
