/**
 * The daily games: today's set, everything to play as often as you like, and your streaks, records and
 * boards. Two homes for the same pieces (Dec 22, 2026): the Games screen as it always was, and, once
 * someone can open Rebuild (which takes the Games spot in the main tabs), the Games tab in Levels
 * (routes/points.tsx), split into its own three sections.
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Award, Check, ChevronRight, Clock, Flame, Gift, Lock, RotateCcw, Swords, Trophy } from "lucide-react";
import { CAREER_SPORTS } from "@/lib/games/career/career";

import { useAuth } from "@/lib/auth";
import { gamesHomeQuery } from "@/lib/games.functions";
import { DAILY_GAMES, GAME_INFO, GAME_SPORTS, SPORT_GAMES, type GameKey, type GameSport } from "@/lib/games/sports";
import { GAMES_BADGES, GAMES_EARN, GAMES_UNLOCKS } from "@/lib/games/rewards";
import { SHOW_MS, TRIVIA, addDays, easternDay, showStartMs } from "@/lib/trivia-show";
import { GamesShell, SportPills, sfx } from "@/components/games/kit";
import { GameCover, gameTitle } from "@/components/games/covers";
import { useGamesSport } from "@/components/games/sport-pref";

const SHELF: GameKey[] = ["perfect", "builder", "duel", "mystery", "grid", "path", "chain", "higher", "match", "rank"];

function msToMidnightEastern(): number {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", second: "numeric", hour12: false }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const secs = (get("hour") % 24) * 3600 + get("minute") * 60 + get("second");
  return (86400 - secs) * 1000;
}

/**
 * Clocks draw only once the page is live. The server and the phone never agree on the second, and a
 * mismatch made the whole Games home redraw itself on every open (Dec 21, 2026).
 */
function useNowTick(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function Countdown() {
  const now = useNowTick();
  const ms = now == null ? null : msToMidnightEastern();
  const two = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="inline-flex items-center gap-1 font-display text-lg tabular-nums">
      <Clock className="h-3.5 w-3.5" />
      {ms == null ? "--:--:--" : `${two(Math.floor(ms / 3_600_000))}:${two(Math.floor((ms % 3_600_000) / 60_000))}:${two(Math.floor((ms % 60_000) / 1000))}`}
    </span>
  );
}

/** Tonight's trivia show: a countdown all day, "Live" while it runs. */
function TriviaCard() {
  const tick = useNowTick();
  const now = tick ?? 0;
  const today = showStartMs(easternDay(now));
  const start = now > today + SHOW_MS ? showStartMs(addDays(easternDay(now), 1)) : today;
  const ms = start - now;
  const live = tick != null && ms <= 0;
  const lobby = tick != null && !live && ms <= TRIVIA.lobbyMs;
  const s = Math.max(0, Math.floor(ms / 1000));
  const left = `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return (
    <Link to={"/games/trivia" as never} onClick={() => sfx("tap")} className={`g-versus-card g-rise mt-2.5 flex items-center gap-3 p-4 ${live || lobby ? "g-glow" : ""}`}>
      <span className="min-w-0 flex-1">
        <span className="g-chip">{live ? "Live now" : lobby ? "Lobby open" : "Every night · 8 PM ET"}</span>
        <span className="mt-1.5 block g-title text-3xl leading-none g-chrome">Trivia night</span>
        <span className="mt-1 block text-[12px] leading-snug g-dim">10 questions, 10 seconds each, one miss and you're out. Finish and split {TRIVIA.pool.toLocaleString("en-US")} BB Points.</span>
      </span>
      <span className="text-right">
        <span className="block font-display text-2xl tabular-nums leading-none">{live ? "LIVE" : tick == null ? "--:--:--" : left}</span>
        <span className="text-[10px] font-bold uppercase tracking-wider g-dim">{live ? "tap to watch" : "to question 1"}</span>
      </span>
    </Link>
  );
}

function useHub() {
  const { user } = useAuth();
  const [sport, setSport] = useGamesSport();
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const today = home.data?.today[sport] ?? {};
  const doneCount = DAILY_GAMES.filter((g) => today[g]).length;
  const cfg = SPORT_GAMES[sport];
  const level = home.data?.level ?? 1;
  const nextUnlock = GAMES_UNLOCKS.find((u) => u.level > level);
  const nextDaily = DAILY_GAMES.find((g) => !today[g]);
  const lastPlayed = home.data?.recent[0];
  return { user, sport, setSport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed };
}
type Hub = ReturnType<typeof useHub>;

function StreakRow({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {user && (lastPlayed || (home.data?.streak ?? 0) > 0) && (
        <div className="mt-3 flex gap-2">
          {(home.data?.streak ?? 0) > 0 && (
            <span className={`flex shrink-0 items-center gap-1.5 g-panel-2 px-3 py-2 ${home.data?.streakAtRisk ? "ring-1 ring-[color:var(--g-near)]" : ""}`}>
              <Flame className={`h-4 w-4 g-flame ${home.data?.streakAtRisk ? "text-[color:var(--g-near)]" : "g-accent"}`} />
              <span className="font-display text-lg leading-none tabular-nums">{home.data?.streak}</span>
              <span className="text-[10px] font-bold uppercase leading-tight tracking-wider g-dim">
                {home.data?.streakAtRisk ? (
                  <>
                    day streak
                    <br />
                    <span className="text-[color:var(--g-near)]">play a daily today</span>
                  </>
                ) : (
                  "day streak"
                )}
              </span>
            </span>
          )}
          {lastPlayed && (
            <Link
              to="/games/$sport/$game"
              params={{ sport: lastPlayed.sport, game: lastPlayed.game }}
              search={{ mode: "unlimited", v: undefined }}
              onClick={() => sfx("tap")}
              className="flex min-w-0 flex-1 items-center gap-2 g-panel-2 px-3 py-2"
            >
              <RotateCcw className="h-4 w-4 shrink-0 g-accent" />
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">Run it back · {gameTitle(lastPlayed.game, lastPlayed.sport)}</span>
              <span className="shrink-0 font-display text-base g-accent">{lastPlayed.line}</span>
            </Link>
          )}
        </div>
      )}

    </>
  );
}

function Versus({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Versus: the front door for every 1v1 */}
      <Link to="/games/play" search={{ kind: undefined, code: undefined }} onClick={() => sfx("tap")} className="g-versus-card g-rise mt-3 flex items-center gap-3 p-4">
        <span className="g-medal" data-tier="gold" aria-hidden><Swords className="h-6 w-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block g-title text-4xl leading-none g-chrome">Versus</span>
          <span className="mt-1 block text-[12px] leading-snug g-dim">1v1 in every head-to-head game. Play now always finds you a match, and wins move you up the ladder.</span>
        </span>
        {(home.data?.duelsWaiting ?? 0) > 0 ? <span className="g-chip"><Swords className="h-3.5 w-3.5" />{home.data?.duelsWaiting} waiting</span> : <span className="g-btn !min-h-10 px-4 !text-lg">Play</span>}
      </Link>

    </>
  );
}

function Today({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Today */}
      <section className="mt-4">
        <div className="mb-2 flex items-end justify-between px-1">
          <div>
            <h2 className="g-title text-3xl">Today</h2>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] g-dim">
              {user ? `${doneCount} of ${DAILY_GAMES.length} done · ${cfg.label}` : `${DAILY_GAMES.length} dailies · ${cfg.label}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] g-dim">New in</p>
            <Countdown />
          </div>
        </div>
        <div className="mb-2.5 g-panel-2 p-3">
          <div className="g-today-track" aria-hidden>
            {DAILY_GAMES.map((g) => <i key={g} data-on={today[g] ? "1" : "0"} />)}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <p className="min-w-0 flex-1 text-[12px] leading-snug">
              {doneCount >= DAILY_GAMES.length ? (
                <span className="font-bold g-good">Swept. All {DAILY_GAMES.length} done in {cfg.label} today.</span>
              ) : (
                <>
                  <Gift className="mr-1 inline h-3.5 w-3.5 g-accent" />
                  <span className="font-bold">+{GAMES_EARN.daily} BB each</span>
                  <span className="g-dim"> · finish all {DAILY_GAMES.length} for </span>
                  <span className="font-bold g-accent">+{GAMES_EARN.sweep}</span>
                </>
              )}
            </p>
            {nextDaily ? (
              <Link to="/games/$sport/$game" params={{ sport, game: nextDaily }} search={{ mode: "daily", v: undefined }} onClick={() => sfx("lock")} className="g-btn !min-h-9 shrink-0 !rounded-xl px-3 !text-base">
                {doneCount === 0 ? "Start" : "Next"} · {nextDaily === "perfect" ? cfg.perfectName : GAME_INFO[nextDaily].short}
              </Link>
            ) : (
              <Link to="/games/play" search={{ kind: undefined, code: undefined }} onClick={() => sfx("tap")} className="g-btn-ghost !min-h-9 shrink-0 px-3 text-[13px]">
                <Swords className="h-4 w-4" /> Go 1v1
              </Link>
            )}
          </div>
        </div>
        <div className="-mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 desk:mx-0 desk:grid desk:grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] desk:overflow-visible desk:px-0">
          {DAILY_GAMES.map((g, i) => {
            const done = today[g];
            return (
              <Link
                key={g}
                to="/games/$sport/$game"
                params={{ sport, game: g }}
                search={{ mode: "daily", v: undefined }}
                onClick={() => sfx("tap")}
                className={`g-rise relative w-28 shrink-0 snap-start desk:w-auto overflow-hidden rounded-2xl ${done ? "g-panel-2" : "g-panel g-glow"}`}
                style={{ animationDelay: `${i * 40}ms` }}
                data-game={g}
              >
                <div className="games-arcade h-20 !bg-transparent" data-game={g}>
                  <GameCover game={g} sport={sport} />
                </div>
                <div className="px-2 py-1.5">
                  <p className="truncate font-display text-[17px] leading-tight">{g === "perfect" ? cfg.perfectName : GAME_INFO[g].short}</p>
                  <p className={`truncate text-[11px] font-bold ${done ? "g-good" : "g-dim"}`}>{done ? done.line || "Done" : "Play"}</p>
                </div>
                {done && (
                  <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--g-good)] text-[color:var(--g-shade)] g-pop">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </section>

    </>
  );
}

function Career({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {CAREER_SPORTS.includes(sport) && (
        <Link to="/games/career" search={{ sport, v: undefined }} onClick={() => sfx("tap")} className="career-gold g-rise mt-5 block overflow-hidden rounded-[1.2rem] border border-[color:var(--ga)]/60 p-4" style={{ background: "linear-gradient(135deg, color-mix(in oklch, var(--ga) 30%, var(--g-bg)), var(--g-bg) 70%)" }}>
          <span className="g-chip">New</span>
          <p className="mt-2 g-title text-4xl g-chrome">Becoming a Baller</p>
          <p className="mt-1 text-[13px] leading-snug g-dim">Build your player from real players' attributes, get drafted by a real team, play out your career and chase the Hall of Fame.</p>
          <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold" style={{ color: "var(--ga)" }}>
            Start a career <ChevronRight className="h-4 w-4" />
          </span>
        </Link>
      )}

    </>
  );
}

function Spin({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Multiplayer + Spin Draft */}
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <Link to="/games/spin" onClick={() => sfx("tap")} className="g-rise col-span-2 block overflow-hidden rounded-[1.2rem] border border-[color:var(--ga)]/60 p-4" style={{ background: "linear-gradient(135deg, color-mix(in oklch, var(--gb) 35%, var(--g-bg)), var(--g-bg) 75%)" }}>
          <span className="g-chip">New · NFL</span>
          <p className="mt-2 g-title text-4xl g-chrome">Spin Draft</p>
          <p className="mt-1 text-[13px] leading-snug g-dim">A random team and season every round. Draft a fantasy team with the stats hidden, then see who really scored. Solo, 1v1 or rooms up to 8.</p>
          <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold" style={{ color: "var(--ga)" }}>Spin <ChevronRight className="h-4 w-4" /></span>
        </Link>
      </div>

    </>
  );
}

function Shelf({ h, unlimited = false }: { h: Hub; /** Every game opens in Unlimited instead of today's daily. */ unlimited?: boolean }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Shelf */}
      <section className="mt-5">
        <h2 className="mb-2 px-1 g-title text-3xl">{unlimited ? "As much as you like" : "Play"}</h2>
        <div className="grid grid-cols-2 gap-2.5 desk:grid-cols-4 desk:gap-3">
          {SHELF.map((g, i) => {
            const big = g === "perfect" || g === "builder";
            const body = (
              <>
                <div className={big ? "h-36" : "h-24"}>
                  <GameCover game={g} sport={sport} />
                </div>
                <div className="flex items-center gap-2 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className={`g-title g-accent ${big ? "truncate text-3xl" : "line-clamp-2 text-[clamp(1.15rem,5.4vw,1.5rem)] leading-[0.95]"}`}>{gameTitle(g, sport)}</p>
                    <p className="line-clamp-2 text-[12px] leading-snug g-dim">{GAME_INFO[g].blurb}</p>
                  </div>
                  {g === "duel" && (home.data?.duelsWaiting ?? 0) > 0 ? (
                    <span className="g-chip">
                      <Swords className="h-3.5 w-3.5" />
                      {home.data?.duelsWaiting}
                    </span>
                  ) : (
                    <ChevronRight className="h-5 w-5 shrink-0 g-dim" />
                  )}
                </div>
              </>
            );
            const cls = `games-arcade g-rise overflow-hidden rounded-[1.2rem] border border-[color:var(--g-line)] ${big ? "col-span-2" : ""}`;
            const style = { animationDelay: `${i * 35}ms` };
            if (g === "duel")
              return (
                <Link key={g} to="/games/play" search={{ kind: "builder", code: undefined }} onClick={() => sfx("tap")} className={cls} data-game={g} style={style}>
                  {body}
                </Link>
              );
            return (
              <Link
                key={g}
                to="/games/$sport/$game"
                params={{ sport, game: g }}
                search={{ mode: unlimited || g === "builder" ? "unlimited" : "daily", v: undefined }}
                onClick={() => sfx("tap")}
                className={cls}
                data-game={g}
                style={style}
              >
                {body}
              </Link>
            );
          })}
        </div>
      </section>

    </>
  );
}

function Boards({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Leaderboards */}
      <Link to="/games/board" search={{ sport, game: "perfect" }} className="mt-5 flex items-center gap-3 g-panel p-4" onClick={() => sfx("tap")}>
        <Trophy className="h-8 w-8 g-accent" />
        <div className="flex-1">
          <p className="g-title text-2xl">Leaderboards</p>
          <p className="text-[12px] g-dim">Today, this week, all time — everyone, friends and your leagues.</p>
        </div>
        <ChevronRight className="h-5 w-5 g-dim" />
      </Link>

    </>
  );
}

function Unlocks({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Level unlocks */}
      {user && (
        <section className="mt-4 g-panel p-4">
          <div className="flex items-center justify-between">
            <p className="g-title text-2xl">Unlocks</p>
            <span className="g-chip">Level {level}</span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {GAMES_UNLOCKS.filter((u) => u.level > 1).map((u) => {
              const open = level >= u.level;
              return (
                <li key={u.key} className={`flex items-center gap-2 text-[13px] ${open ? "" : "g-dim"}`}>
                  {open ? <Check className="h-4 w-4 g-good" /> : <Lock className="h-4 w-4" />}
                  <span className="w-12 shrink-0 font-display text-base">Lv {u.level}</span>
                  <span>{u.label}</span>
                </li>
              );
            })}
          </ul>
          {nextUnlock && <p className="mt-2 text-[12px] g-accent">Next at Level {nextUnlock.level}: {nextUnlock.label}.</p>}
        </section>
      )}

    </>
  );
}

function TrophyCase({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* Trophy case */}
      {user && (
        <section className="mt-4 g-panel p-4">
          <p className="g-title text-2xl">Trophy case</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {GAMES_BADGES.map((b) => {
              const have = home.data?.badges.includes(b.key);
              return (
                <div key={b.key} className={`flex flex-col items-center gap-1 rounded-xl p-2 text-center ${have ? "g-panel-2" : "opacity-35"}`}>
                  <Award className={`h-6 w-6 ${have ? "g-accent" : ""}`} />
                  <span className="font-display text-[15px] leading-none">{b.label}</span>
                  <span className="text-[10px] leading-tight g-dim">{b.blurb}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[12px] g-dim">Best streak: {home.data?.bestStreak ?? 0} days</p>
        </section>
      )}

    </>
  );
}

function History({ h }: { h: Hub }) {
  const { user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed } = h;
  void [user, sport, home, today, doneCount, cfg, level, nextUnlock, nextDaily, lastPlayed];
  return (
    <>
      {/* History */}
      {user && (home.data?.recent.length ?? 0) > 0 && (
        <section className="mt-4 g-panel p-4">
          <p className="g-title text-2xl">History</p>
          <ul className="mt-2 divide-y divide-[color:var(--g-line)]">
            {home.data!.recent.map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2 text-[13px]">
                <span>
                  <span className="font-display text-base">{gameTitle(r.game, r.sport)}</span> <span className="g-dim">· {SPORT_GAMES[r.sport]?.label ?? String(r.sport).toUpperCase()} · {r.mode === "daily" ? "Daily" : "Unlimited"}</span>
                </span>
                <span className="font-display text-lg g-accent">{r.line}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

    </>
  );
}

/** The Games screen (members, until Rebuild opens to everyone). */
export function GamesHome() {
  const h = useHub();
  return (
    <GamesShell title="Games" back={false} deskWide>
      <section className="relative overflow-hidden rounded-[1.4rem] g-panel p-4">
        <div className="pointer-events-none absolute inset-x-0 top-2 overflow-hidden whitespace-nowrap opacity-[0.07]">
          <div className="g-marquee inline-block g-title text-6xl">
            82-0 · 17-0 · 44-0 · BUILD A BALLER · BUILD A QB · MYSTERY PLAYER · GRID · CAREER PATH · CHAIN · HIGHER OR LOWER · STAT MATCH · BLIND RANK · 82-0 · 17-0 · 44-0 · BUILD A BALLER · BUILD A QB · MYSTERY PLAYER · GRID · CAREER PATH ·
          </div>
        </div>
        <p className="relative text-[11px] font-extrabold uppercase tracking-[0.3em] g-dim">BB Sports</p>
        <h1 className="relative g-title g-title-xl g-chrome">Games</h1>
        <p className="relative mt-1 text-sm g-dim">Every player, every team, every season since the early 2000s.</p>
        <div className="relative mt-3">
          <SportPills sport={h.sport} sports={GAME_SPORTS} onPick={h.setSport} />
        </div>
      </section>
      <StreakRow h={h} />
      <Versus h={h} />
      <TriviaCard />
      <Today h={h} />
      <Career h={h} />
      <Spin h={h} />
      <Shelf h={h} />
      <Boards h={h} />
      <Unlocks h={h} />
      <TrophyCase h={h} />
      <History h={h} />
      <Credits sport={h.sport} />
    </GamesShell>
  );
}

export const GAME_PARTS = ["today", "unlimited", "streaks"] as const;
export type GamePart = (typeof GAME_PARTS)[number];
const PART_NAME: Record<GamePart, string> = { today: "Today", unlimited: "Unlimited", streaks: "Streaks and boards" };

/** The Games tab in Levels: the same games in three sections. */
export function GamesInLevels({ part, setPart }: { part: GamePart; setPart: (p: GamePart) => void }) {
  const h = useHub();
  return (
    <div className="games-arcade -mx-3 !min-h-0 px-3 pb-5 pt-3 desk:mx-0 desk:rounded-2xl">
      <div role="group" aria-label="Games sections" className="grid grid-cols-[1fr_1fr_1.6fr] gap-1.5">
        {GAME_PARTS.map((p) => (
          <button key={p} type="button" aria-pressed={p === part} onClick={() => setPart(p)} className={`h-11 rounded-xl px-1 text-[13px] font-bold ${p === part ? "g-panel g-glow g-accent" : "g-panel-2 g-dim"}`}>
            {PART_NAME[p]}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <SportPills sport={h.sport} sports={GAME_SPORTS} onPick={h.setSport} />
      </div>
      {part === "today" && (
        <>
          <Today h={h} />
          <TriviaCard />
          <StreakRow h={h} />
        </>
      )}
      {part === "unlimited" && (
        <>
          <Versus h={h} />
          <Shelf h={h} unlimited />
          <Career h={h} />
          <Spin h={h} />
        </>
      )}
      {part === "streaks" && (
        <>
          <StreakRow h={h} />
          <Boards h={h} />
          <TrophyCase h={h} />
          <Unlocks h={h} />
          <History h={h} />
        </>
      )}
      <Credits sport={h.sport} />
    </div>
  );
}

function Credits({ sport }: { sport: GameSport }) {
  const text = useMemo(() => CREDITS[sport], [sport]);
  return <p className="mt-6 px-2 text-center text-[11px] leading-snug g-dim">{text} Ratings and records come from the app's own model, fitted on every finished team-season. A season still being played counts toward current players in the guessing games; drafts and stat comparisons use finished seasons.</p>;
}

const CREDITS: Record<GameSport, string> = {
  nfl: "NFL stats, schedules and players from nflverse (1999 on).",
  nba: "NBA box scores from ESPN via the SportsDataverse (2001-02 on).",
  wnba: "WNBA box scores from ESPN via the SportsDataverse (2003 on).",
  mlb: "MLB stats from the Lahman Baseball Database (1901-2022), © Sean Lahman, CC BY-SA 3.0, and from ESPN box scores via sportsleader-data (2023 on; doubles, triples, steals and hit-by-pitches for those seasons are split from each game's team totals). The Games baseball file is shared under the same license.",
  nhl: "NHL box scores, schedules and rosters from the NHL via the SportsDataverse (2009-10 on).",
  ncaaf: "College football box scores and rosters from ESPN via the SportsDataverse (2004 on).",
  ncaam: "Men's college basketball box scores from ESPN via the SportsDataverse (2004-05 on).",
  ncaaw: "Women's college basketball box scores from ESPN via the SportsDataverse (2013-14 on).",
};
