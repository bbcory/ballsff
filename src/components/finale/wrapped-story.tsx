/**
 * Season Wrapped: a tap-through story of one team's season. Tap the right side
 * to go on, the left to go back. Every slide can be saved as a story image;
 * the last one is the summary card.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Share2, Trophy, X } from "lucide-react";
import { toast } from "sonner";

import { AwardArt, tierForAward } from "@/components/finale/award-art";
import { Button } from "@/components/ui/button";
import type { FinaleCardSpec } from "@/lib/finale-card";
import { haptic } from "@/lib/haptics";
import type { LeagueWrap, TeamWrap } from "@/lib/season-wrap";

const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const ord = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
const rec = (r: { w: number; l: number; t: number }) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;

export interface Slide { key: string; tone: "gold" | "cyan" | "muted"; body: ReactNode; share: FinaleCardSpec }

export function buildSlides(w: TeamWrap, league: LeagueWrap | null): Slide[] {
  const s: Slide[] = [];
  const sub = `${w.teamName} · ${w.leagueName}`;
  // This is the league's own season recap, not an app-wide one: every label names the league and season.
  const kick = `${w.leagueName} · ${w.season}`;

  s.push({
    key: "intro", tone: "gold",
    body: (
      <>
        <Kicker>{w.season} season recap</Kicker>
        <h2 className="bb-wrap-count mt-4 break-words font-display text-[clamp(36px,11vw,56px)] uppercase leading-[0.92]">{w.leagueName}</h2>
        <Lead>{w.teamName}</Lead>
        <Note>Tap to start. Tap the left side to go back.</Note>
      </>
    ),
    share: { kicker: kick, title: w.teamName, big: `${w.season}`, bigLabel: "Season recap", sub: w.leagueName },
  });

  const champ = w.outcome.status === "champion";
  const consChamp = w.outcome.consolation === "champion";
  s.push({
    key: "finish", tone: champ ? "gold" : w.outcome.status === "missed" ? "muted" : "gold",
    body: (
      <>
        <Kicker>How it ended</Kicker>
        {(champ || consChamp) && <Trophy className={`bb-wrap-count h-16 w-16 ${consChamp ? "text-muted-foreground" : "text-primary"}`} />}
        <Big>{champ ? "Champions" : w.outcome.status === "runner-up" ? "Runner-up" : consChamp ? "Consolation champions" : rec(w.record)}</Big>
        <Lead>{w.headline}</Lead>
        <Stats rows={[
          ["Regular season", `${rec(w.record)} · ${ord(w.rank)} of ${w.teams}`],
          ...(w.outcome.seed ? [["Playoff seed", `#${w.outcome.seed}`] as [string, string]] : []),
          ...w.outcome.games.map((g) => [g.round, `${g.won ? "W" : "L"} ${f1(g.pts)}–${f1(g.oppPts)}`] as [string, string]),
        ]} />
      </>
    ),
    share: { kicker: kick, title: champ ? "Champions" : "How it ended", big: champ ? "🏆" : rec(w.record), bigLabel: w.headline, lines: w.outcome.games.map((g) => `${g.round}: ${g.won ? "W" : "L"} ${f1(g.pts)}–${f1(g.oppPts)}`), sub },
  });

  const vsAvg = w.ppg - w.leagueAvgPpg;
  s.push({
    key: "points", tone: "gold",
    body: (
      <>
        <Kicker>Points scored</Kicker>
        <Big>{f1(w.pf)}</Big>
        <Lead>{w.pfRank === 1 ? "The most in the league." : `${ord(w.pfRank)} most in the league.`}</Lead>
        <Stats rows={[
          ["Per week", f1(w.ppg)],
          ["League average", f1(w.leagueAvgPpg)],
          ["Points against", f1(w.pa)],
        ]} />
        <Note>{vsAvg >= 0 ? `${f1(vsAvg)} a week better than the average team.` : `${f1(-vsAvg)} a week under the average team.`}</Note>
      </>
    ),
    share: { kicker: kick, title: "Points scored", big: f1(w.pf), bigLabel: `${ord(w.pfRank)} in the league · ${f1(w.ppg)} a week`, sub },
  });

  if (w.bestWeek && w.worstWeek) {
    s.push({
      key: "weeks", tone: "cyan",
      body: (
        <>
          <Kicker>Your best week</Kicker>
          <Big>{f1(w.bestWeek.pts)}</Big>
          <Lead>Week {w.bestWeek.week}{w.bestWeek.opp ? ` vs ${w.bestWeek.opp}` : ""}{w.bestWeek.won === false ? ", and somehow still lost." : "."}</Lead>
          <div className="mt-8 w-full rounded-2xl border border-border bg-surface/70 px-4 py-3 text-left">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">And the one to forget</p>
            <p className="num mt-1 text-[28px] font-bold">{f1(w.worstWeek.pts)}</p>
            <p className="text-[13px] text-muted-foreground">Week {w.worstWeek.week}{w.worstWeek.opp ? ` vs ${w.worstWeek.opp}` : ""}{w.worstWeek.won ? " — and you won anyway." : ""}</p>
          </div>
        </>
      ),
      share: { kicker: kick, title: "Best week", big: f1(w.bestWeek.pts), bigLabel: `Week ${w.bestWeek.week}${w.bestWeek.opp ? ` vs ${w.bestWeek.opp}` : ""}`, lines: [`Worst: ${f1(w.worstWeek.pts)} in Week ${w.worstWeek.week}`], tone: "cyan", sub },
    });
  }

  const mvp = w.players[0];
  if (mvp) {
    s.push({
      key: "mvp", tone: "gold",
      body: (
        <>
          <Kicker>Your MVP</Kicker>
          {mvp.headshot ? <img decoding="async" src={mvp.headshot} alt="" className="bb-wrap-count h-28 w-28 rounded-full border-2 border-primary bg-surface-2 object-cover" /> : null}
          <Big small>{mvp.name}</Big>
          <Lead>{f1(mvp.pts)} points in your lineup over {mvp.starts} starts{w.mvpShare >= 0.15 ? ` — ${Math.round(w.mvpShare * 100)}% of everything you scored.` : "."}</Lead>
          <div className="mt-6 w-full space-y-1.5">
            {w.players.slice(1).map((p, i) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl bg-surface/70 px-3 py-2 text-left">
                <span className="num w-5 text-[13px] font-bold text-muted-foreground">{i + 2}</span>
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{p.name} <span className="text-muted-foreground">{p.position}</span></span>
                <span className="num text-[14px] font-bold">{f1(p.pts)}</span>
              </div>
            ))}
          </div>
          {mvp.best && <Note>His best game for you: {f1(mvp.best.pts)} in Week {mvp.best.week}.</Note>}
        </>
      ),
      share: { kicker: kick, title: "Season MVP", big: f1(mvp.pts), bigLabel: mvp.name, lines: w.players.slice(1).map((p, i) => `${i + 2}. ${p.name} ${f1(p.pts)}`), sub },
    });
  }

  if (w.bench && w.bench.left > 0) {
    const b = w.bench;
    s.push({
      key: "bench", tone: "muted",
      body: (
        <>
          <Kicker>Left on the bench</Kicker>
          <Big>{f1(b.left)}</Big>
          <Lead>Points your bench scored that a better lineup would have started.</Lead>
          <Stats rows={[
            ["Losses your bench would have won", `${b.costlyLosses}`],
            ...(b.worst ? [[`Worst week (Week ${b.worst.week})`, `${f1(b.worst.left)} left`] as [string, string]] : []),
          ]} />
          {b.worst?.lostBy != null && b.worst.left > b.worst.lostBy && <Note>Week {b.worst.week} you lost by {f1(b.worst.lostBy)}. We don't have to talk about it.</Note>}
        </>
      ),
      share: { kicker: kick, title: "Left on the bench", big: f1(b.left), bigLabel: `${b.costlyLosses} loss${b.costlyLosses === 1 ? "" : "es"} the bench would have won`, tone: "muted", sub },
    });
  }

  if (w.draft && (w.draft.firstPick || w.draft.best || w.draft.worst)) {
    const d = w.draft;
    s.push({
      key: "draft", tone: "cyan",
      body: (
        <>
          <Kicker>Draft night</Kicker>
          {d.firstPick && <><Big small>{d.firstPick.name}</Big><Lead>Your first pick gave you {f1(d.firstPick.pts)} points.</Lead></>}
          <div className="mt-6 w-full space-y-2 text-left">
            {d.best && <Card label="Steal of your draft" title={d.best.name} detail={d.best.detail.split(" · ").slice(1).join(" · ")} />}
            {d.worst && <Card label="The one that hurt" title={d.worst.name} detail={d.worst.detail.split(" · ").slice(1).join(" · ")} />}
          </div>
        </>
      ),
      share: { kicker: kick, title: "Draft night", big: d.firstPick?.name, bigLabel: d.firstPick ? `First pick · ${f1(d.firstPick.pts)} points` : undefined, lines: [d.best ? `Steal: ${d.best.name}` : "", d.worst ? `Bust: ${d.worst.name}` : ""].filter(Boolean), tone: "cyan", sub },
    });
  }

  const m = w.moves;
  if (m.adds + m.drops + m.trades > 0 || m.bestAdd) {
    s.push({
      key: "moves", tone: "gold",
      body: (
        <>
          <Kicker>Roster moves</Kicker>
          <Big>{m.adds + m.trades}</Big>
          <Lead>{m.adds} pickup{m.adds === 1 ? "" : "s"} and {m.trades} trade{m.trades === 1 ? "" : "s"}.</Lead>
          <div className="mt-6 w-full space-y-2 text-left">
            {m.bestAdd && <Card label="Best pickup" title={m.bestAdd.name} detail={`${f1(m.bestAdd.pts)} points in your lineup after the add`} />}
            {m.worstDrop && <Card label="Worst drop" title={m.worstDrop.name} detail={`${f1(m.worstDrop.pts)} points after you cut him`} />}
          </div>
        </>
      ),
      share: { kicker: kick, title: "Roster moves", big: `${m.adds + m.trades}`, bigLabel: `${m.adds} pickups · ${m.trades} trades`, lines: [m.bestAdd ? `Best pickup: ${m.bestAdd.name}` : "", m.worstDrop ? `Worst drop: ${m.worstDrop.name}` : ""].filter(Boolean), sub },
    });
  }

  const L = w.luck;
  if (L.allPlayW + L.allPlayL > 0) {
    const lucky = L.diff >= 1, unlucky = L.diff <= -1;
    s.push({
      key: "luck", tone: lucky ? "gold" : unlucky ? "muted" : "cyan",
      body: (
        <>
          <Kicker>Luck check</Kicker>
          <Big>{L.diff > 0 ? `+${f1(L.diff)}` : f1(L.diff)}</Big>
          <Lead>{lucky ? "Wins more than your scores earned. The schedule liked you." : unlucky ? "Wins fewer than your scores deserved. Brutal schedule." : "Your record matched your scoring. No excuses either way."}</Lead>
          <Stats rows={[
            ["Actual wins", `${w.record.w}`],
            ["Wins your scores earned", f1(L.expectedWins)],
            ["Record vs every team, every week", `${L.allPlayW}-${L.allPlayL}`],
            ["Lost with a top-half score", `${L.toughLosses}`],
            ["Won with a bottom-half score", `${L.luckyWins}`],
          ]} />
        </>
      ),
      share: { kicker: kick, title: "Luck check", big: L.diff > 0 ? `+${f1(L.diff)}` : f1(L.diff), bigLabel: "wins vs what your scores earned", lines: [`Record vs everyone: ${L.allPlayW}-${L.allPlayL}`, `${L.toughLosses} tough losses · ${L.luckyWins} lucky wins`], sub },
    });
  }

  if (w.rival) {
    const r = w.rival;
    s.push({
      key: "rival", tone: "cyan",
      body: (
        <>
          <Kicker>Your rival this year</Kicker>
          <Big small>{r.name}</Big>
          <Lead>{r.w > r.l ? `You had their number: ${r.w}-${r.l}.` : r.w < r.l ? `They had your number: ${r.w}-${r.l}.` : `Dead even at ${r.w}-${r.l}.`}</Lead>
          <Stats rows={[["Your points vs them", f1(r.pf)], ["Their points vs you", f1(r.pa)]]} />
          <div className="mt-4 w-full space-y-2 text-left">
            {w.biggestWin && <Card label="Biggest win" title={`+${f1(w.biggestWin.margin)} vs ${w.biggestWin.opp}`} detail={`Week ${w.biggestWin.week} · ${f1(w.biggestWin.pts)}–${f1(w.biggestWin.oppPts)}`} />}
            {w.worstLoss && <Card label="Worst loss" title={`−${f1(w.worstLoss.margin)} vs ${w.worstLoss.opp}`} detail={`Week ${w.worstLoss.week} · ${f1(w.worstLoss.pts)}–${f1(w.worstLoss.oppPts)}`} />}
          </div>
        </>
      ),
      share: { kicker: kick, title: "Rival of the year", big: `${r.w}-${r.l}`, bigLabel: `vs ${r.name}`, lines: [w.biggestWin ? `Biggest win: +${f1(w.biggestWin.margin)}` : "", w.worstLoss ? `Worst loss: −${f1(w.worstLoss.margin)}` : ""].filter(Boolean), tone: "cyan", sub },
    });
  }

  if (w.closeGames.w + w.closeGames.l > 0 || w.streak.win > 1) {
    s.push({
      key: "clutch", tone: "gold",
      body: (
        <>
          <Kicker>Under pressure</Kicker>
          <Big>{w.closeGames.w}-{w.closeGames.l}</Big>
          <Lead>In games decided by less than 10.</Lead>
          <Stats rows={[["Longest win streak", `${w.streak.win}`], ["Longest losing streak", `${w.streak.lose}`]]} />
        </>
      ),
      share: { kicker: kick, title: "Close games", big: `${w.closeGames.w}-${w.closeGames.l}`, bigLabel: "in games decided by less than 10", lines: [`Longest win streak: ${w.streak.win}`], sub },
    });
  }

  if (w.awards.length) {
    const good = w.awards.filter((a) => !a.negative), bad = w.awards.filter((a) => a.negative);
    s.push({
      key: "awards", tone: "gold",
      body: (
        <>
          <Kicker>Your trophy shelf</Kicker>
          <Big>{good.length}</Big>
          <Lead>award{good.length === 1 ? "" : "s"} won{bad.length ? `, plus ${bad.length} you'd rather not talk about` : ""}.</Lead>
          <div className="mt-5 grid w-full grid-cols-2 gap-2">
            {[...good, ...bad].slice(0, 8).map((a) => (
              <div key={a.key} className="flex items-center gap-2 rounded-xl bg-surface/70 px-2 py-1.5 text-left">
                <AwardArt awardKey={a.key} tier={a.key === "champion" ? "champion" : tierForAward({ key: a.key, negative: a.negative })} size={34} />
                <div className="min-w-0"><p className="truncate text-[12px] font-bold">{a.title}</p><p className="num truncate text-[11px] text-muted-foreground">{a.display}</p></div>
              </div>
            ))}
          </div>
        </>
      ),
      share: { kicker: kick, title: "Trophy shelf", big: `${good.length}`, bigLabel: `award${good.length === 1 ? "" : "s"} won`, lines: good.slice(0, 6).map((a) => a.title), sub },
    });
  }

  s.push({
    key: "type", tone: "cyan",
    body: (
      <>
        <Kicker>Your manager type</Kicker>
        <Huge>{w.archetype.title}</Huge>
        <Lead>{w.archetype.line}</Lead>
      </>
    ),
    share: { kicker: kick, title: "Manager type", big: w.archetype.title, bigLabel: w.archetype.line, tone: "cyan", sub },
  });

  if (league) {
    s.push({
      key: "league", tone: "gold",
      body: (
        <>
          <Kicker>The league's year</Kicker>
          {league.champion && <><Big small>{league.champion.name}</Big><Lead>{w.season} champion{league.runnerUp ? `, over ${league.runnerUp.name}` : ""}.</Lead></>}
          <Stats rows={[
            ...(league.highestWeek ? [["Highest score", `${f1(league.highestWeek.pts)} · ${league.highestWeek.name}, Wk ${league.highestWeek.week}`] as [string, string]] : []),
            ...(league.closestGame ? [["Closest game", `${f1(league.closestGame.margin)} · ${league.closestGame.winner} over ${league.closestGame.loser}`] as [string, string]] : []),
            ...(league.biggestBlowout ? [["Biggest blowout", `${f1(league.biggestBlowout.margin)} · ${league.biggestBlowout.winner}`] as [string, string]] : []),
            ...(league.topPlayer ? [["Top player", `${league.topPlayer.name} · ${f1(league.topPlayer.pts)} (${league.topPlayer.teamName})`] as [string, string]] : []),
            ["Points scored, all teams", f1(league.totals.points)],
            ...(league.totals.trades ? [["Trades", `${league.totals.trades}`] as [string, string]] : []),
            ...(league.totals.adds ? [["Pickups", `${league.totals.adds}`] as [string, string]] : []),
          ]} />
        </>
      ),
      share: { kicker: `${w.season} · ${w.leagueName}`, title: "The league's year", big: league.champion?.name, bigLabel: league.champion ? `${w.season} champion` : undefined, lines: [league.highestWeek ? `High score: ${f1(league.highestWeek.pts)} (${league.highestWeek.name})` : "", league.closestGame ? `Closest: ${f1(league.closestGame.margin)}` : ""].filter(Boolean), sub: w.leagueName },
    });
  }

  s.push({
    key: "summary", tone: "gold",
    body: (
      <>
        <Kicker>{w.season} · {w.leagueName}</Kicker>
        <Big small>{w.teamName}</Big>
        <Lead>{w.headline}</Lead>
        <div className="mt-5 w-full space-y-1.5 text-left">
          {w.highlights.map((h) => <p key={h} className="rounded-xl bg-surface/70 px-3 py-2 text-[14px] font-semibold">{h}</p>)}
        </div>
        <p className="mt-4 text-[13px] font-bold text-primary">{w.archetype.title}</p>
      </>
    ),
    share: { kicker: kick, title: w.teamName, big: rec(w.record), bigLabel: w.headline, lines: [...w.highlights, w.archetype.title], sub: w.leagueName },
  });
  return s;
}

export function WrappedStory({ wrap, league, leagueId, preview, onDone }: { wrap: TeamWrap; league: LeagueWrap | null; leagueId: string; preview?: boolean; onDone?: () => void }) {
  const slides = useMemo(() => buildSlides(wrap, league), [wrap, league]);
  return (
    <StoryFrame slides={slides} title={`${wrap.leagueName} · ${wrap.season} season recap`} preview={preview} onDone={onDone}
      lastAction={<Link to="/awards-night/$leagueId" params={{ leagueId }} className="flex h-12 flex-1 items-center justify-center rounded-xl bg-primary text-[14px] font-bold text-primary-foreground">Awards Night</Link>} />
  );
}

/** Full-screen tap-through story with progress bars and a share button for every slide. */
export function StoryFrame({ slides, title, preview, onDone, lastAction }: { slides: Slide[]; title: string; preview?: boolean | undefined; onDone?: (() => void) | undefined; lastAction?: ReactNode }) {
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const [saving, setSaving] = useState(false);
  const cur = slides[Math.min(i, slides.length - 1)]!;
  const last = i >= slides.length - 1;
  // X goes back to wherever you were (it used to open the Wrapped hub, which looked like another story you
  // couldn't get out of). Opened straight from a link with nothing behind it: go home.
  const router = useRouter();
  const close = () => {
    const idx = (window.history.state as { __TSR_index?: number } | null)?.__TSR_index ?? 0;
    if (idx > 0) router.history.back();
    else void navigate({ to: "/" });
  };
  useEffect(() => { if (last) onDone?.(); }, [last, onDone]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") setI((x) => Math.min(slides.length - 1, x + 1)); if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1)); if (e.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  const tap = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    haptic("light");
    if (e.clientX - r.left < r.width * 0.3) setI((x) => Math.max(0, x - 1));
    else setI((x) => Math.min(slides.length - 1, x + 1));
  };
  const share = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const { shareFinaleCard } = await import("@/lib/finale-card");
      await shareFinaleCard({ ...cur.share, tone: cur.share.tone ?? cur.tone }, `wrapped-${cur.key}.png`);
    } catch { toast.error("Couldn't make that image."); }
    finally { setSaving(false); }
  };
  const glow = cur.tone === "cyan" ? "var(--color-lab)" : cur.tone === "muted" ? "var(--color-muted-foreground)" : "var(--color-primary)";

  return (
    <div className="fixed inset-0 z-[90] flex flex-col overflow-hidden bg-background text-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.16] transition-[background] duration-700" style={{ background: `radial-gradient(ellipse at 85% 10%, ${glow} 0%, transparent 60%)` }} />
      <header className="relative z-10 px-3 pt-[max(0.6rem,var(--safe-top))]">
        <div className="flex gap-1">
          {slides.map((sl, k) => <div key={sl.key} className={`h-1 flex-1 rounded-full ${k <= i ? "bg-primary" : "bg-surface-2"}`} />)}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-[12px] font-semibold text-muted-foreground">{title}</p>
          {preview && <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold text-warning">PREVIEW</span>}
          <button type="button" onClick={close} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
        </div>
      </header>
      <div role="button" tabIndex={0} aria-label="Next" onClick={tap} className="relative z-10 flex min-h-0 flex-1 cursor-pointer select-none flex-col items-center justify-center overflow-y-auto px-7 text-center">
        <div key={cur.key} className="bb-wrap-in flex w-full max-w-sm flex-col items-center">{cur.body}</div>
      </div>
      <footer className="relative z-10 flex gap-2 px-4 pb-[max(1rem,var(--safe-bottom))] pt-2">
        <Button type="button" variant="outline" className="h-12 flex-1 rounded-xl text-[14px] font-bold" disabled={saving} onClick={() => void share()}>
          <Share2 className="h-4 w-4" />{saving ? "Saving…" : last ? "Share summary" : "Share this"}
        </Button>
        {last && lastAction}
      </footer>
    </div>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-extrabold uppercase tracking-[0.28em] text-primary">{children}</p>;
}
export function Huge({ children }: { children: ReactNode }) {
  return <h2 className="bb-wrap-count mt-4 font-display text-[64px] uppercase leading-[0.88]">{children}</h2>;
}
export function Big({ children, small }: { children: ReactNode; small?: boolean }) {
  return <p className={`bb-wrap-count num mt-4 font-display uppercase leading-[0.9] text-primary ${small ? "text-[50px]" : "text-[96px]"}`}>{children}</p>;
}
export function Lead({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-[17px] font-semibold leading-snug">{children}</p>;
}
export function Note({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-[13px] text-muted-foreground">{children}</p>;
}
export function Stats({ rows }: { rows: [string, string][] }) {
  if (!rows.length) return null;
  return (
    <div className="mt-6 w-full divide-y divide-border rounded-2xl border border-border bg-surface/70 text-left">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1 text-[13px] text-muted-foreground">{k}</span>
          <span className="num shrink-0 text-right text-[14px] font-bold">{v}</span>
        </div>
      ))}
    </div>
  );
}
export function Card({ label, title, detail }: { label: string; title: string; detail?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/70 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-[17px] font-bold">{title}</p>
      {detail && <p className="text-[12px] text-muted-foreground">{detail}</p>}
    </div>
  );
}
