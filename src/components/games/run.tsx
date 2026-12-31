/**
 * Run flow shared by every game: get a seed (the server deals it when you're
 * signed in, so results count), keep progress on the device so a refresh
 * resumes, submit at the end (the server replays and scores it), and show the
 * result with points, rank, badges and a share card.
 */
import { NOT_LOADED } from "@/lib/shown-error";
import { said } from "@/lib/shown-toasts";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, ChevronRight, Flame, Share2, Trophy } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { beginRun, gamesHomeQuery, submitRun } from "@/lib/games.functions";
import { dailySeed, freshSeed } from "@/lib/games/rng";
import { scoreSubmission, type Scored, type Submission } from "@/lib/games/verify";
import type { PackIndex } from "@/lib/games/pack";
import type { Scope } from "@/lib/games/knowledge";
import { GAMES_BADGES, GAMES_EARN } from "@/lib/games/rewards";
import { DAILY_GAMES, GAME_INFO, SPORT_GAMES, type GameKey, type GameSport } from "@/lib/games/sports";
import { renderShareCard, type ShareCardInput } from "@/lib/games/share-card";
import { shareImage } from "@/lib/story-card";
import { ShareButton } from "@/components/chat/share-button";
import { Roll, confetti, sfx } from "./kit";

export type RunMode = "daily" | "unlimited";

export interface RunInfo {
  key: string;
  runId: string | null;
  seed: number;
  day: string;
  mode: RunMode;
  /** Already finished today (Daily): show the saved line instead of replaying. */
  done: { line: string; score: number } | null;
  avoid: number[];
}

export interface RunResult {
  scored: Scored;
  paid: Array<{ label: string; amount: number }>;
  rank: number | null;
  streak: number | null;
  newBadges: string[];
  /** Saved only on this device (signed out, or the server couldn't be reached). */
  local: boolean;
}

export function easternToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

/**
 * Multiplayer races: a game rendered inside a RaceContext sends its finished run to the
 * room (the server scores it there) instead of the Daily/Unlimited run. `progress` tells
 * the room how many moves you've made, so your opponent sees you playing (never what you played).
 */
export const RaceContext = createContext<{ submit: (sub: Submission) => Promise<void>; progress?: (moves: number) => void } | null>(null);

/** A rough move count from any game's saved state (guesses, calls, filled squares, chain links, tries). */
export function movesIn(v: unknown): number {
  if (Array.isArray(v)) return v.filter((x) => x !== -1 && x !== null).length;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (Array.isArray(o["chain"])) return Math.max(0, o["chain"].length - 1);
    if (Array.isArray(o["tries"]) || Array.isArray(o["placed"])) return (Array.isArray(o["tries"]) ? o["tries"].length * 6 : 0) + (Array.isArray(o["placed"]) ? o["placed"].filter((x) => x !== -1 && x !== null).length : 0);
  }
  return 0;
}

const SAVE = "bb-games-save:";

/** Progress saved on the device for one run (resume after a refresh). */
export function useSaved<T>(key: string | null, initial: () => T): [T, (v: T | ((p: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    if (!key || typeof window === "undefined") return initial();
    try {
      const raw = localStorage.getItem(SAVE + key);
      return raw ? (JSON.parse(raw) as T) : initial();
    } catch {
      return initial();
    }
  });
  const race = useContext(RaceContext);
  const moves = race?.progress ? movesIn(value) : 0;
  useEffect(() => {
    if (moves > 0) race?.progress?.(moves);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moves]);
  const keyRef = useRef(key);
  useEffect(() => {
    if (keyRef.current === key) return;
    keyRef.current = key;
    try {
      const raw = key ? localStorage.getItem(SAVE + key) : null;
      setValue(raw ? (JSON.parse(raw) as T) : initial());
    } catch {
      setValue(initial());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = (v: T | ((p: T) => T)) => {
    setValue((prev) => {
      const next = typeof v === "function" ? (v as (p: T) => T)(prev) : v;
      if (key) {
        try {
          localStorage.setItem(SAVE + key, JSON.stringify(next));
        } catch {
          /* storage full or private */
        }
      }
      return next;
    });
  };
  return [value, set];
}

export function clearSaved(key: string) {
  try {
    localStorage.removeItem(SAVE + key);
  } catch {
    /* ignore */
  }
}

/** Start (or resume) a run. `nonce` changes start a new Unlimited run. */
export function useRun(sport: GameSport, game: GameKey, mode: RunMode, variant: string, nonce: number) {
  const { user, ready } = useAuth();
  const [info, setInfo] = useState<RunInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setInfo(null);
    setError(null);
    const day = easternToday();
    if (!user) {
      const seed = mode === "daily" ? dailySeed(day, game, sport) : freshSeed();
      setInfo({ key: `local:${game}:${sport}:${mode}:${mode === "daily" ? day : seed}:${variant}`, runId: null, seed, day, mode, done: null, avoid: [] });
      return;
    }
    beginRun({ data: { sport, game, mode, variant, fresh: nonce > 0 } })
      .then((r) => {
        if (cancelled) return;
        setInfo({ key: `run:${r.runId}`, runId: r.runId, seed: r.seed, day: r.day, mode, done: r.done ? { line: r.line, score: r.score } : null, avoid: r.avoid });
      })
      .catch((e) => {
        if (cancelled) return;
        // Server unreachable: play on the device; the result just won't count.
        const seed = mode === "daily" ? dailySeed(day, game, sport) : freshSeed();
        setError(e instanceof Error ? (said(e.message, NOT_LOADED) as string) : "Couldn't reach the server");
        setInfo({ key: `local:${game}:${sport}:${mode}:${mode === "daily" ? day : seed}:${variant}`, runId: null, seed, day, mode, done: null, avoid: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [ready, user, sport, game, mode, variant, nonce]);
  return { info, error };
}

/** Submit a finished run: server-checked when signed in, scored on the device otherwise. */
/**
 * Multiplayer races: a game rendered inside a RaceContext sends its finished run to the
 * room (the server scores it there) instead of the Daily/Unlimited run.
 */


export function useSubmit(index: PackIndex, info: RunInfo | null) {
  const qc = useQueryClient();
  const race = useContext(RaceContext);
  return useMutation({
    mutationFn: async (sub: Submission): Promise<RunResult> => {
      const local = (): RunResult => ({ scored: scoreSubmission(index, sub), paid: [], rank: null, streak: null, newBadges: [], local: true });
      if (race) {
        try { await race.submit(sub); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't send your finish"); }
        return local();
      }
      if (!info?.runId) return local();
      try {
        const r = await submitRun({ data: { runId: info.runId, submission: sub as unknown as Record<string, unknown> } });
        return {
          scored: { game: sub.game, score: r.score, line: r.line, detail: JSON.parse(r.detail || "{}") as Record<string, unknown> },
          paid: r.paid ?? [],
          rank: r.rank ?? null,
          streak: r.streak ?? null,
          newBadges: r.newBadges ?? [],
          local: false,
        };
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't save that run");
        return local();
      }
    },
    onSuccess: (r) => {
      if (info) clearSaved(info.key);
      void qc.invalidateQueries({ queryKey: ["games", "home"] });
      void qc.invalidateQueries({ queryKey: ["games", "dot"] });
      void qc.invalidateQueries({ queryKey: ["games", "board"] });
      void qc.invalidateQueries({ queryKey: ["points"] });
      if (r.paid.length) sfx("win");
    },
  });
}

/** The result screen every game ends on. */
export function ResultPanel({
  game,
  sport,
  title,
  headline,
  sub,
  result,
  share,
  children,
  onAgain,
  againLabel = "Play again",
  win,
}: {
  game: GameKey;
  sport: GameSport;
  title: string;
  headline: string;
  sub: string;
  result: RunResult | null;
  share: Omit<ShareCardInput, "game">;
  children?: ReactNode;
  onAgain?: (() => void) | undefined;
  againLabel?: string;
  win?: boolean;
}) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    if (win) {
      confetti(90);
      sfx("horn");
    }
  }, [win]);
  const total = result?.paid.reduce((n, p) => n + p.amount, 0) ?? 0;
  // The points land with a coin sound a beat after the headline.
  const coined = useRef(false);
  useEffect(() => {
    if (coined.current || total <= 0) return;
    coined.current = true;
    const id = setTimeout(() => sfx("coin"), 450);
    return () => clearTimeout(id);
  }, [total]);
  // A finished Daily leads to the next one: the day's track, what is left, and one button.
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const isDaily = !onAgain && DAILY_GAMES.includes(game);
  const doneMap = home.data?.today[sport] ?? {};
  const isDone = (g: GameKey) => g === game ? isDaily || Boolean(doneMap[g]) : Boolean(doneMap[g]);
  const doneCount = DAILY_GAMES.filter(isDone).length;
  const nextDaily = DAILY_GAMES.find((g) => !isDone(g));
  const showTrack = Boolean(user) && isDaily && result != null && !result.local;
  return (
    <section className="g-rise space-y-3">
      <div className="g-panel g-sweep overflow-hidden p-5 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] g-dim">{title}</p>
        <p className="g-title g-title-xl g-chrome mt-1 g-pop">{headline}</p>
        <p className="mt-1 text-sm g-dim">{sub}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 empty:hidden">
          {result?.rank && (
            <span className="inline-flex items-center gap-1.5 g-chip">
              <Trophy className="h-3.5 w-3.5" /> #{result.rank} today
            </span>
          )}
          {(result?.streak ?? 0) > 1 && (
            <span className="inline-flex items-center gap-1.5 g-chip">
              <Flame className="h-3.5 w-3.5 g-flame" /> {result?.streak} day streak
            </span>
          )}
        </div>
      </div>
      {children}
      {result && !result.local && (result.paid.length > 0 || result.newBadges.length > 0) && (
        <div className="g-panel p-4">
          {result.paid.length > 0 && (
            <>
              <div className="flex items-baseline justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] g-dim">BB Points</p>
                <p className="g-title text-3xl g-accent">+<Roll value={total} ms={1100} /></p>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {result.paid.map((p) => (
                  <li key={p.label} className="flex justify-between g-rise">
                    <span>{p.label}</span>
                    <span className="font-display text-lg g-accent">{p.amount > 0 ? `+${p.amount}` : "🎁"}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {result.newBadges.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {result.newBadges.map((b) => {
                const def = GAMES_BADGES.find((x) => x.key === b);
                return (
                  <span key={b} className="g-chip g-stamp">
                    <Award className="h-3.5 w-3.5" /> {def?.label ?? b}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
      {showTrack && (
        <div className="g-panel p-4 g-rise" style={{ animationDelay: "160ms" }}>
          <div className="flex items-baseline justify-between">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] g-dim">Today · {SPORT_GAMES[sport].label}</p>
            <p className="font-display text-lg tabular-nums">{doneCount}<span className="g-dim"> / {DAILY_GAMES.length}</span></p>
          </div>
          <div className="g-today-track mt-2" aria-hidden>
            {DAILY_GAMES.map((g) => <i key={g} data-on={isDone(g) ? "1" : "0"} data-new={g === game ? "1" : "0"} />)}
          </div>
          {nextDaily ? (
            <Link to="/games/$sport/$game" params={{ sport, game: nextDaily }} search={{ mode: "daily", v: undefined }} onClick={() => sfx("lock")} className="g-btn mt-3 w-full !justify-between px-4">
              <span className="min-w-0 truncate">Next · {nextDaily === "perfect" ? SPORT_GAMES[sport].perfectName : GAME_INFO[nextDaily].name}</span>
              <ChevronRight className="h-5 w-5 shrink-0" />
            </Link>
          ) : (
            <p className="mt-3 text-center text-sm font-bold g-good">Swept. Every daily done today.</p>
          )}
          {nextDaily && <p className="mt-2 text-center text-[11px] g-dim">{DAILY_GAMES.length - doneCount} to go · finish all {DAILY_GAMES.length} for +{GAMES_EARN.sweep} BB Points</p>}
        </div>
      )}
      {result?.local && (
        <p className="g-panel-2 p-3 text-center text-[12px] g-dim">
          {user ? "Saved on this phone only — the server couldn't check it." : "Sign in to save streaks, climb leaderboards and earn BB Points."}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="g-btn-ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const blob = await renderShareCard({ game, ...share });
              await shareImage(blob, `bb-${game}-${sport}.png`, GAME_INFO[game].name, "https://bbsports.app/games");
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Couldn't make the image");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Share2 className="h-4 w-4" /> Share
        </button>
        <ShareButton
          label="Send to a chat"
          className="g-btn-ghost col-span-2 order-last"
          share={() => ({
            kind: "games",
            path: `/games/${sport}/${game}`,
            kicker: `${GAME_INFO[game].name} · ${share.kicker}`,
            title: `${share.headline} — ${share.title}`,
            subtitle: [share.sub, result?.rank ? `#${result.rank} today` : ""].filter(Boolean).join(" · ") || null,
            badge: win ? "Win" : null,
            rows: share.lines.slice(0, 8).map((l) => ({ label: l.left, value: l.right ?? "" })),
          })}
          image={() => renderShareCard({ game, ...share })}
          filename={`bb-${game}-${sport}.png`}
        />
        {onAgain ? (
          <button type="button" className="g-btn !min-h-[2.6rem] !text-lg" onClick={onAgain}>
            {againLabel}
          </button>
        ) : (
          <Link to="/games" className={showTrack && nextDaily ? "g-btn-ghost" : "g-btn !min-h-[2.6rem] !text-lg"}>
            Games home
          </Link>
        )}
      </div>
    </section>
  );
}

/** Daily / Unlimited switch at the top of a game. */
export function ModeSwitch({ mode, onMode, hasDaily = true }: { mode: RunMode; onMode: (m: RunMode) => void; hasDaily?: boolean }) {
  if (!hasDaily) return null;
  return (
    <div className="grid grid-cols-2 gap-1 rounded-full p-1 g-panel-2">
      {(["daily", "unlimited"] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => {
            sfx("tap");
            onMode(m);
          }}
          className={`h-8 rounded-full text-[12px] font-extrabold uppercase tracking-[0.14em] ${mode === m ? "g-btn !min-h-8 !rounded-full !text-base" : "g-dim"}`}
        >
          {m === "daily" ? "Daily" : "Unlimited"}
        </button>
      ))}
    </div>
  );
}

const SCOPE_KEY = "bb-games-scope";

/** Player pool for the guessing games: today's players (default) or all-time. Remembered on the device. */
export function useScope(): [Scope, (s: Scope) => void] {
  const [scope, setScope] = useState<Scope>(() => {
    try {
      const v = typeof window === "undefined" ? null : localStorage.getItem(SCOPE_KEY);
      return v === "all" ? "all" : "now";
    } catch {
      return "now";
    }
  });
  const pick = (s: Scope) => {
    setScope(s);
    try {
      localStorage.setItem(SCOPE_KEY, s);
    } catch {
      /* ignore */
    }
  };
  return [scope, pick];
}

/** Now / All-time switch (Unlimited only: dailies always use today's players). */
export function ScopeSwitch({ scope, onScope }: { scope: Scope; onScope: (s: Scope) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-full p-1 g-panel-2">
      {(["now", "all"] as const).map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => {
            sfx("tap");
            onScope(s);
          }}
          className={`h-7 rounded-full text-[11px] font-extrabold uppercase tracking-[0.14em] ${scope === s ? "g-btn !min-h-7 !rounded-full !text-sm" : "g-dim"}`}
        >
          {s === "now" ? "Today's players" : "All-time"}
        </button>
      ))}
    </div>
  );
}

/** Daily already played today: the saved line and a way to Unlimited. */
export function DoneToday({ line, onUnlimited }: { line: string; onUnlimited: () => void }) {
  return (
    <div className="g-panel mt-4 p-6 text-center g-rise">
      <p className="text-[11px] font-bold uppercase tracking-[0.25em] g-dim">Today's daily</p>
      <p className="g-title g-title-xl g-chrome mt-1">{line || "Done"}</p>
      <p className="mt-2 text-sm g-dim">A new one drops at midnight Eastern.</p>
      <button type="button" className="g-btn mt-4 w-full" onClick={onUnlimited}>
        Play Unlimited
      </button>
    </div>
  );
}
