/** Build-a-Player: the designer's workbench. Spin, take a skill, sim the season or a career. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lock, SkipForward } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { gamesHomeQuery } from "@/lib/games.functions";
import { SPORT_GAMES, seasonLabel, type GameSport } from "@/lib/games/sports";
import { player, row, teamSeason, type PackIndex } from "@/lib/games/pack";
import { BUILDER_POOLS, builderNowFrom, builderVersion, buildersFor, finishBuild, rawSkillText, replayBuild, rowSkills, skillRating, type BuilderAction, type BuilderPool } from "@/lib/games/builder";
import { ratingCache } from "@/lib/games/ratings";
import { unlocked } from "@/lib/games/rewards";
import { Face, HelpButton, HowToPlay, Roll, confetti, floater, sfx, slam, sparks, useHowTo } from "./kit";
import { ResultPanel, useRun, useSaved, useSubmit } from "./run";
import { rowLabel } from "./stat-lines";
import { Link } from "@tanstack/react-router";
import { CAREER_SPORTS } from "@/lib/games/career/career";
import { startCareerFromBuild } from "./career/career-game";

interface Saved {
  version: string;
  career: boolean;
  /** Missing on builds saved before pools existed. */
  pool?: BuilderPool;
  actions: BuilderAction[];
  started: boolean;
}

function skillTone(r: number) {
  return r >= 85 ? "g-good" : r >= 60 ? "g-near" : r >= 35 ? "" : "g-bad";
}

const POOL_KEY = "bb-games-builder-pool";

function lastPool(): BuilderPool {
  try {
    const v = localStorage.getItem(POOL_KEY);
    if (v === "now" || v === "classic" || v === "all") return v;
  } catch {
    /* ignore */
  }
  return "now";
}

function rememberPool(p: BuilderPool) {
  try {
    localStorage.setItem(POOL_KEY, p);
  } catch {
    /* ignore */
  }
}

export function BuilderGame({ index, sport, variant }: { index: PackIndex; sport: GameSport; variant: string | undefined }) {
  const [nonce, setNonce] = useState(0);
  const versions = buildersFor(sport);
  const [version, setVersion] = useState(variant && builderVersion(sport, variant) ? variant : (versions[0]?.key ?? "baller"));
  const { info, error } = useRun(sport, "builder", "unlimited", version, nonce);
  const howTo = useHowTo("builder");
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        {versions.length > 1 ? (
          <div className="flex flex-1 gap-1">
            {versions.map((v) => (
              <button key={v.key} type="button" onClick={() => setVersion(v.key)} className={`h-9 flex-1 rounded-full text-[12px] font-extrabold uppercase ${version === v.key ? "g-btn !min-h-9 !rounded-full !text-base" : "g-panel-2"}`}>
                {v.label.replace("Build a ", "")}
              </button>
            ))}
          </div>
        ) : (
          <p className="flex-1 g-title text-2xl g-accent">{versions[0]?.label}</p>
        )}
        <HelpButton onClick={howTo.show} />
      </div>
      <HowToPlay game="builder" open={howTo.open} onClose={howTo.close} />
      {error && <p className="g-panel-2 p-2 text-center text-[12px] g-dim">Offline: this run won't count.</p>}
      {info && <Build key={info.key} index={index} sport={sport} version={version} info={info} onAgain={() => setNonce((n) => n + 1)} />}
    </div>
  );
}

function Build({ index, sport, version, info, onAgain }: { index: PackIndex; sport: GameSport; version: string; info: NonNullable<ReturnType<typeof useRun>["info"]>; onAgain: () => void }) {
  const { user } = useAuth();
  const home = useQuery({ ...gamesHomeQuery(), enabled: Boolean(user) });
  const level = home.data?.level ?? 1;
  const careerOpen = unlocked("career", level);
  const v = builderVersion(sport, version)!;
  const [saved, setSaved] = useSaved<Saved>(info.key, () => ({ version, career: false, pool: lastPool(), actions: [], started: false }));
  const submit = useSubmit(index, info);
  const config = { sport, version, seed: info.seed, career: saved.career, ...(saved.pool ? { pool: saved.pool } : {}) };
  const state = useMemo(() => {
    try {
      return replayBuild(index, config, saved.actions);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, info.seed, saved.career, saved.pool, saved.actions, version]);
  const [flip, setFlip] = useState(0);
  const sent = useRef(false);
  useEffect(() => {
    if (state?.done && !sent.current && !submit.data) {
      sent.current = true;
      submit.mutate({ game: "builder", config, actions: saved.actions });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.done]);

  if (!saved.started)
    return (
      <div className="g-blueprint g-rise p-5 text-center">
        <p className="g-title text-5xl g-chrome">{v.label}</p>
        <p className="mt-1 text-sm text-[color:var(--g-ink)]/80">{v.skills.length} skills from {v.skills.length} spins. 3 passes.</p>
        <div className="mt-4 rounded-xl bg-[color:var(--g-shade)]/30 p-3 text-left">
          <span className="font-display text-lg">Players</span>
          <div className="mt-1.5 flex gap-1">
            {BUILDER_POOLS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  rememberPool(p.key);
                  setSaved((s) => ({ ...s, pool: p.key }));
                }}
                className={`h-8 flex-1 rounded-full text-[12px] font-extrabold uppercase ${(saved.pool ?? "all") === p.key ? "g-btn !min-h-8 !rounded-full !text-base" : "g-panel-2"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <span className="mt-1.5 block text-[11px] text-[color:var(--g-ink)]/70">
            {(saved.pool ?? "all") === "now"
              ? `${seasonLabel(sport, builderNowFrom(index))} to today. Starter-level seasons only.`
              : saved.pool === "classic"
                ? `Before ${seasonLabel(sport, builderNowFrom(index))}. Starter-level seasons only.`
                : "Every era. Starter-level seasons only."}
          </span>
        </div>
        <label className={`mt-4 flex items-center justify-between rounded-xl bg-[color:var(--g-shade)]/30 p-3 text-left ${careerOpen ? "" : "opacity-50"}`}>
          <span>
            <span className="flex items-center gap-1 font-display text-lg">{!careerOpen && <Lock className="h-4 w-4" />} Career mode</span>
            <span className="block text-[11px] text-[color:var(--g-ink)]/70">{careerOpen ? "15 seasons, a rise and a fall, a Hall of Fame verdict." : "Unlocks at Level 10."}</span>
          </span>
          <input type="checkbox" disabled={!careerOpen} checked={saved.career} onChange={(e) => setSaved((s) => ({ ...s, career: e.target.checked }))} className="h-6 w-6 accent-[color:var(--ga)]" />
        </label>
        <button
          type="button"
          className="g-btn mt-4 w-full"
          onClick={() => {
            sfx("spin");
            setSaved((s) => ({ ...s, started: true }));
          }}
        >
          Spin the first player
        </button>
      </div>
    );
  if (!state) return <p className="g-panel p-4 text-center">That build didn't load.</p>;

  const values = ratingCache(index).value;
  const takenCount = Object.keys(state.taken).length;
  const partial = v.skills.map((s) => state.taken[s.key]?.pct ?? 0);
  const ovrSoFar = takenCount ? Math.round(40 + 59 * (partial.reduce((a, b) => a + b, 0) / takenCount)) : 0;

  if (state.done) {
    const r = finishBuild(index, state, values);
    const comp = r.comp >= 0 ? row(index, r.comp) : null;
    return (
      <ResultPanel
        game="builder"
        sport={sport}
        title={v.label}
        headline={`${r.overall} OVR`}
        sub={`${r.verdict}${comp ? ` · plays like ${rowLabel(index, r.comp)} ${player(index, comp.p).n}` : ""}`}
        result={submit.data ?? null}
        win={r.overall >= 93}
        onAgain={onAgain}
        againLabel="Build again"
        share={{
          kicker: `${SPORT_GAMES[sport].label} · ${v.label}`,
          title: r.verdict,
          headline: `${r.overall}`,
          sub: comp ? `Plays like ${rowLabel(index, r.comp)} ${player(index, comp.p).n}` : "",
          lines: r.skills.map((s) => ({ left: `${s.label}${s.from >= 0 ? ` · ${player(index, row(index, s.from).p).n}` : ""}`, right: String(s.rating) })),
        }}
      >
        {CAREER_SPORTS.includes(sport) && (
          <Link
            to="/games/career"
            search={{ sport, v: version }}
            onClick={() => {
              sfx("horn");
              startCareerFromBuild(sport, version, { config: { sport, version, seed: info.seed, career: false, ...(saved.pool ? { pool: saved.pool } : {}) }, actions: saved.actions });
            }}
            className="career-gold block overflow-hidden rounded-[1.2rem] border border-[color:var(--ga)] p-4"
            style={{ background: "linear-gradient(135deg, color-mix(in oklch, var(--ga) 32%, var(--g-bg)), var(--g-bg) 75%)" }}
          >
            <p className="g-title text-3xl g-chrome">Become a Baller</p>
            <p className="mt-0.5 text-[12.5px] g-dim">Take this {r.overall} OVR player to the draft and play out his career on a real team.</p>
            <span className="mt-2 inline-flex items-center gap-1 text-[13px] font-bold" style={{ color: "var(--ga)" }}>
              Go to the draft →
            </span>
          </Link>
        )}
        <div className="g-panel p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Season</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {r.season.line.map((x) => (
              <div key={x.label} className="g-panel-2 p-2 text-center">
                <p className="font-display text-xl leading-none">{x.value}</p>
                <p className="text-[10px] font-bold uppercase g-dim">{x.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm">
            Team: <span className="font-display text-lg g-accent">{r.season.wins}-{r.season.losses}</span>
            {r.season.awards.length > 0 && <span className="g-dim"> · {r.season.awards.join(" · ")}</span>}
          </p>
        </div>
        {r.career && (
          <div className="g-panel overflow-hidden p-3">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Career</p>
            <div className="mt-2 max-h-72 overflow-y-auto">
              <table className="w-full text-[12px]">
                <tbody>
                  {r.career.map((s) => (
                    <tr key={s.year} className="border-b border-[color:var(--g-line)]">
                      <td className="py-1 font-display text-base">Y{s.year}</td>
                      <td className="font-display text-base g-accent">{s.rating}</td>
                      <td className="g-dim">{s.line.slice(0, 3).map((x) => `${x.value} ${x.label}`).join(" · ")}</td>
                      <td className="text-right">{s.awards[0] ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="g-panel p-3">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Where each skill came from</p>
          <ul className="mt-2 space-y-1">
            {r.skills.map((s) => (
              <li key={s.key} className="flex items-center justify-between text-[13px]">
                <span>{s.label}</span>
                <span className="g-dim">{s.from >= 0 ? `${rowLabel(index, s.from)} ${player(index, row(index, s.from).p).n}` : ""}</span>
                <span className={`w-8 text-right font-display text-lg ${skillTone(s.rating)}`}>{s.rating}</span>
              </li>
            ))}
          </ul>
        </div>
      </ResultPanel>
    );
  }

  const board = state.board;
  const br = row(index, board);
  const bpl = player(index, br.p);
  const skills = rowSkills(index, v, board);
  const t = teamSeason(index, br.ts);
  const take = (key: string, el?: Element | null) => {
    // An elite skill (90+) gets its moment; a poor one (under 60) is just locked in.
    const k = v.skills.findIndex((x) => x.key === key);
    const rating = skillRating(skills[k] ?? 0.5);
    if (rating >= 90) {
      sfx("good", 4);
      sparks(el, "gold", 14);
      floater(rating >= 97 ? "Elite" : "Big get", el, "gold");
    } else sfx("lock");
    setFlip((f) => f + 1);
    setSaved((s) => ({ ...s, actions: [...s.actions, { t: "take", skill: key }] }));
  };
  return (
    <div className="space-y-3">
      {/* Workbench */}
      <div className="g-blueprint relative overflow-hidden p-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-[color:var(--g-ink)]/70">
            Spin {takenCount + 1} of {v.skills.length}
          </p>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase text-[color:var(--g-ink)]/60">Build OVR</p>
            <p className="g-title text-4xl leading-none text-[color:var(--g-ink)]">{takenCount ? <Roll value={ovrSoFar} /> : "--"}</p>
          </div>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {v.skills.map((s) => {
            const got = state.taken[s.key];
            const rating = got ? skillRating(got.pct) : null;
            return (
              <div key={s.key} className={`flex items-center justify-between rounded-lg border px-2 py-1.5 ${got ? "border-[color:var(--g-ink)]/30 bg-[color:var(--g-shade)]/40 g-pop" : "border-dashed border-[color:var(--g-ink)]/30 bg-[color:var(--g-shade)]/15"}`}>
                <span className="text-[11px] font-bold uppercase tracking-wide text-[color:var(--g-ink)]/85">{s.label}</span>
                <span className={`font-display text-xl leading-none ${rating ? skillTone(rating) : "text-[color:var(--g-ink)]/30"}`}>{rating ?? "—"}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The wheel */}
      <div key={flip} className="g-panel g-flip p-3">
        <div className="flex items-center gap-3">
          <Face index={index} p={br.p} color={index.pack.teams[t.t]?.c} size={56} />
          <div className="min-w-0 flex-1">
            <p className="truncate g-title text-3xl leading-none">{bpl.n}</p>
            <p className="text-[12px] g-dim">{rowLabel(index, board)}</p>
          </div>
          <button
            type="button"
            className="g-btn-ghost"
            disabled={state.passes <= 0}
            onClick={() => {
              sfx("spin");
              setFlip((f) => f + 1);
              setSaved((s) => ({ ...s, actions: [...s.actions, { t: "pass" }] }));
            }}
          >
            <SkipForward className="h-4 w-4" /> Pass ({state.passes})
          </button>
        </div>
        <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim">Take one skill</p>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {v.skills.map((s, k) => {
            const rating = skillRating(skills[k] ?? 0.5);
            const filled = Boolean(state.taken[s.key]);
            return (
              <button
                key={s.key}
                type="button"
                disabled={filled}
                onClick={(e) => take(s.key, e.currentTarget)}
                className={`flex items-center justify-between rounded-xl p-2 text-left transition-transform active:scale-[.97] ${filled ? "opacity-30" : "g-panel-2"}`}
              >
                <span>
                  <span className="block text-[12px] font-bold">{s.label}</span>
                  <span className="block text-[10px] g-dim">
                    {rawSkillText(index, v, board, k)} {s.unit}
                  </span>
                </span>
                <span className={`font-display text-2xl ${skillTone(rating)}`}>{rating}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-center text-[11px] g-dim">Ratings are where he ranked in his own season (1–99).</p>
    </div>
  );
}
