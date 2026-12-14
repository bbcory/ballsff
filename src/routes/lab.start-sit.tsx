import { ShareFrame } from "@/components/lab/share-frame";
import { useEffect, useMemo, useState } from "react";
import { AskBallerButton } from "@/components/baller/ask-button";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Check, Clock3, Maximize2, RefreshCw, ShieldAlert, Sparkles, Target, X } from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Users } from "lucide-react";
import { toast } from "sonner";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { dash, gameFlags, matchupRanks, startReason, usageSummary } from "@/lib/lab-boards";
import * as B from "@/lib/lab-boards";
import { Card, InjuryTag, Loading, PlayerLine, PlayerPicker, ShareButton, TeamToggle, Why, shareLabCard } from "@/components/lab/lab-ui";
import { createLabPoll, startSitTake } from "@/lib/lab.functions";
import { lineupSwaps, myTeam, type LabPlayer } from "@/lib/lab";
import { availability } from "@/lib/player-context";
import { RangeStrip } from "@/components/charts/kit";
import { explainStartSit, type StartSitEvidence } from "@/lib/start-sit-reasoning";
import { ActInLeague } from "@/components/lab/league-actions";

export const Route = createFileRoute("/lab/start-sit")({
  validateSearch: (s: Record<string, unknown>) => ({ ids: typeof s["ids"] === "string" ? s["ids"] : undefined }),
  head: () => ({
    meta: [
      { title: "Start/Sit — Lab | BB Sports" },
      { name: "description", content: "Compare any players for this week: projection, range, matchup, usage, game script and a clear verdict." },
      { property: "og:title", content: "Start/Sit — Lab" },
      { property: "og:description", content: "Who to start this week, with floor, ceiling, matchup and confidence." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StartSitPage,
});

/** This week's floor/ceiling: the projection stretched by the player's own week-to-week swing. */
function weekRange(p: LabPlayer) {
  const r = B.outcomeRange(p);
  if (r.floor === null || r.ceiling === null) return { lo: Math.round(p.week * 6) / 10, hi: Math.round(p.week * 16) / 10 };
  return { lo: r.floor, hi: r.ceiling };
}

function confidence(order: LabPlayer[]) {
  const [a, b] = order;
  if (!a || !b || a.week <= 0) return null;
  const rel = (a.week - b.week) / Math.max(1, a.week);
  let c: "High" | "Medium" | "Toss-up" = rel >= 0.18 ? "High" : rel >= 0.07 ? "Medium" : "Toss-up";
  if (availability(a.injury) === "questionable" && c === "High") c = "Medium";
  return c;
}

function StartSitPage() {
  const { pool, poolLoading, byId, roster, slots, league, useMyTeam } = useLab();
  const { ids } = Route.useSearch();
  const navigate = useNavigate();
  const poll = useServerFn(createLabPoll);
  const intel = useLabIntel().data ?? null;
  const ranks = useMemo(() => matchupRanks(intel), [intel]);
  const flags = useMemo(() => gameFlags(intel), [intel]);
  const picked = (ids ?? "").split(",").filter(Boolean).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const set = (list: LabPlayer[]) => void navigate({ to: "/lab/start-sit", search: { ids: list.map((p) => p.id).join(",") || undefined }, replace: true });
  const result = picked.length >= 2 ? explainStartSit(picked, intel) : null;
  const conf = result ? confidence(result.order) : null;
  const team = myTeam(league);
  const swaps = useMemo(() => (useMyTeam && roster.length && team?.starters.length ? lineupSwaps(roster, slots, team.starters) : null), [useMyTeam, roster, slots, team]);
  const implied = (t: string) => {
    for (const o of intel?.odds ?? []) { if (o.home === t) return o.impliedHome; if (o.away === t) return o.impliedAway; }
    return null;
  };
  const [shot, setShot] = useState(false);
  const [takeText, setTakeText] = useState("");
  const rostered = (id: string) => roster.some((r) => r.id === id);
  const flagFor = (t: string) => flags.find((f) => f.home === t || f.away === t)?.flags ?? [];

  if (poolLoading || !pool) return <Loading />;
  const order = result?.order ?? picked;
  const [first, second] = order;
  const verdictText = result ? `${result.summary} ${result.caveat}` : "";
  return (
    <ShareFrame title="Start / Sit" sub={`Week ${pool.week}. Add any players — up to four — and we'll call it.`}>
      <TeamToggle what="your lineup" />
      {first && second && rostered(first.id) && rostered(second.id) ? <AskBallerButton variant="bar" className="share-hide mb-3" question={`${first.name} or ${second.name} this week?`} label="Ask Big Baller to break it down" /> : null}

      {result?.pick && first && second && (() => {
        const toss = conf === "Toss-up";
        const chips = order.slice(0, 2).flatMap((p) => {
          const out: { t: string; bad: boolean }[] = [];
          if (p.injury) out.push({ t: `${p.name.split(" ").slice(-1)[0]}: ${p.injury}`, bad: true });
          if (!p.opp) out.push({ t: `${p.name.split(" ").slice(-1)[0]}: bye`, bad: true });
          const r = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
          if (r != null && r >= 25) out.push({ t: `${p.name.split(" ").slice(-1)[0]}: tough matchup`, bad: true });
          if (r != null && r <= 8) out.push({ t: `${p.name.split(" ").slice(-1)[0]}: soft matchup`, bad: false });
          const g = intel?.games.find((g) => g.week === pool.week && (g.home === p.team || g.away === p.team));
          const w = intel?.weather.find((w) => w.home === g?.home);
          if (w && !w.dome && ((w.windMph ?? 0) >= 15 || (w.precipPct ?? 0) >= 60)) out.push({ t: `${p.team} weather: ${(w.windMph ?? 0) >= 15 ? `${w.windMph} mph wind` : `${w.precipPct}% rain`}`, bad: true });
          const weeks = [...(intel?.usage[p.id] ?? [])].sort((a, b) => b.w - a.w);
          const key = p.pos === "RB" ? "carShare" : "tgtShare";
          const a = weeks[0]?.[key], b = weeks[1]?.[key];
          if (a != null && b != null && Math.abs(a - b) >= 0.08) out.push({ t: `${p.name.split(" ").slice(-1)[0]}: usage ${a > b ? "up" : "down"} ${Math.round(Math.abs(a - b) * 100)} pts`, bad: a < b });
          return out;
        });
        return (
          <section className={`mb-3 overflow-hidden rounded-2xl border p-3 ${toss ? "border-warning/40 bg-gradient-to-br from-warning/10 via-surface-1 to-surface-1" : "border-success/40 bg-gradient-to-br from-success/15 via-surface-1 to-surface-1"}`}>
            <div className="flex items-center gap-3">
              {first.headshot ? <img loading="lazy" decoding="async" src={first.headshot} alt="" className={`h-14 w-14 shrink-0 rounded-full bg-surface-2 object-cover ring-2 ${toss ? "ring-warning/60" : "ring-success/60"}`} /> : <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 font-bold">{first.pos}</span>}
              <div className="min-w-0 flex-1">
                <p className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] ${toss ? "text-warning" : "text-success"}`}><Crown className="h-3 w-3" /> {toss ? "Toss-up · slight lean" : "Start"}</p>
                <p className="truncate font-display text-2xl uppercase leading-none">{first.name}</p>
                <p className="mt-1 text-[13px] font-semibold leading-snug">
                  {result.summary}
                </p>
                <p className="mt-1 text-[12px] text-muted-foreground">{result.caveat}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Projected {first.week} vs {second.week} · context is already included, not added again</p>
              </div>
              {conf && <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold uppercase ${conf === "High" ? "bg-success/20 text-success" : conf === "Medium" ? "bg-warning/20 text-warning" : "bg-surface-2 text-muted-foreground"}`}>{conf === "Toss-up" ? "Toss-up" : `${conf} confidence`}</span>}
            </div>
            {chips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {chips.slice(0, 5).map((c) => <span key={c.t} className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${c.bad ? "border-warning/40 bg-warning/10 text-warning" : "border-success/40 bg-success/10 text-success"}`}>{c.t}</span>)}
              </div>
            )}
            <TakeBox onTake={setTakeText} ids={order.map((p) => p.id).join(",")} team={team?.name ?? null} facts={order.slice(0, 4).map((p) => {
              const u = usageSummary(intel?.usage[p.id]);
              const r = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
              const rg = weekRange(p);
              return `${p.name} (${p.pos}, ${p.team}${p.opp ? ` vs ${p.opp}` : ", bye"}${p.injury ? `, ${p.injury}` : ""}${rostered(p.id) ? ", on manager's team" : ""}): proj ${p.week} (range ${rg.lo}-${rg.hi}), ${p.posRank ? `${p.pos}${p.posRank}, ` : ""}matchup rank ${r ?? "?"}/32 (1=easiest), season ${p.ppg} ppg, last3 ${u.last3Ppr ?? "?"}, ${p.pos === "RB" ? `carry share ${u.carShare ?? "?"}%` : `target share ${u.tgtShare ?? "?"}%`}, team total ${implied(p.team) ?? "?"}, boom ${p.boom}%${p.projMove ? `, proj moved ${p.projMove} since Tue` : ""}${p.why?.length ? `, drivers: ${p.why.join("; ")}` : ""}${flagFor(p.team).length ? `, notes: ${flagFor(p.team).join("; ")}` : ""}`;
            }).join("\n") + `\nModel pick: ${first.name}, confidence ${conf ?? "?"}.\nComparative evidence: ${result.evidence.map((e) => `${e.favors}: ${e.text}`).join("\n")}\nExplanation: ${result.summary}\nCaution: ${result.caveat}`} />
            <Button variant="outline" onClick={() => setShot(true)} className="mt-2 w-full text-xs"><Maximize2 /> Full screen comparison</Button>
            {shot && <ShotView order={order} first={first} conf={conf} take={takeText} reasoning={verdictText} evidence={result.evidence} week={pool.week} mr={(p) => (p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null)} usage={(p) => usageSummary(intel?.usage[p.id])} onClose={() => setShot(false)} />}
            <details className="mt-2 text-[11px] text-muted-foreground"><summary className="cursor-pointer font-semibold">Full breakdown</summary><div className="mt-2 space-y-2">{result.evidence.map((e, i) => <p key={`${e.kind}-${i}`}><b className={e.favors === "pick" ? "text-success" : "text-warning"}>{e.favors === "pick" ? "Supports the pick" : e.favors === "alternative" ? "Other player's edge" : "Watch out"}: </b>{e.text}</p>)}{result.drivers.length > 0 && <p><b>Engine context: </b>{result.drivers.join("; ")}</p>}{!result.evidence.length && <p>{result.summary}</p>}</div></details>
          </section>
        );
      })()}

      {useMyTeam && roster.length > 0 && picked.length === 0 && (() => {
        // Closest starter-vs-bench calls at the same position on your roster.
        const startersSet = new Set(team?.starters ?? []);
        const pairs: [LabPlayer, LabPlayer][] = [];
        if (swaps && swaps.gain > 0.3) swaps.start.forEach((p, i) => { const q = swaps.sit[i]; if (q) pairs.push([p, q]); });
        const bench = roster.filter((p) => !startersSet.has(p.id) && p.opp && p.pos !== "K" && p.pos !== "DEF");
        for (const st of roster.filter((p) => startersSet.has(p.id) && p.pos !== "K" && p.pos !== "DEF")) {
          const alt = bench.filter((b) => b.pos === st.pos).sort((a, b) => Math.abs(a.week - st.week) - Math.abs(b.week - st.week))[0];
          if (alt && !pairs.some(([a, b]) => [a.id, b.id].includes(st.id))) pairs.push([st, alt]);
        }
        const top = pairs.sort((a, b) => Math.abs(a[0].week - a[1].week) - Math.abs(b[0].week - b[1].week)).slice(0, 3);
        if (!top.length) return null;
        return (
          <Card title="Your closest calls">
            <div className="grid gap-1.5">
              {top.map(([a, b]) => (
                <button key={`${a.id}-${b.id}`} type="button" onClick={() => set([a, b])} className="flex items-center justify-between rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-left text-[13px]">
                  <span className="min-w-0 truncate"><b>{a.name}</b> <span className="text-muted-foreground">or</span> <b>{b.name}</b></span>
                  <span className="shrink-0 text-[11px] font-semibold text-lab">Compare ›</span>
                </button>
              ))}
            </div>
          </Card>
        );
      })()}

      <div className="mb-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(order.length, 2))}, minmax(0, 1fr))` }}>
        {order.map((p, i) => {
          const u = usageSummary(intel?.usage[p.id]);
          const mr = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
          const win = result && i === 0;
          const imp = implied(p.team);
          const fl = flagFor(p.team);
          return (
            <div key={p.id} className={`relative rounded-2xl border p-2.5 ${win ? "border-success/50 bg-success/5" : "border-border bg-surface-1"}`}>
              <button type="button" onClick={() => set(picked.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="absolute right-1.5 top-1.5 h-6 w-6 rounded-full text-[13px] text-muted-foreground">×</button>
              <div className="flex items-center gap-2 pr-5">
                {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">{p.pos}</span>}
                <span className="min-w-0">
                  <span className="flex items-center gap-1"><span className="truncate text-[13px] font-bold">{p.name}</span><InjuryTag injury={p.injury} /></span>
                  <span className="block truncate text-[10px] text-muted-foreground">{p.pos} · {p.team} · {p.opp ? `vs ${p.opp}` : "bye"}</span>
                </span>
              </div>
              {(() => {
                const rg = weekRange(p);
                const weeks = [...(intel?.usage[p.id] ?? [])].sort((a, b) => b.w - a.w);
                const key = p.pos === "RB" ? "carShare" : "tgtShare";
                const ua = weeks[0]?.[key], ub = weeks[1]?.[key];
                const g = intel?.games.find((g) => g.week === pool.week && (g.home === p.team || g.away === p.team));
                const w = intel?.weather.find((w) => w.home === g?.home);
                const kick = p.kickoff ? new Date(p.kickoff).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }) : null;
                const maxHi = Math.max(...order.map((o) => weekRange(o).hi), 1);
                return (
                  <>
                    <div className="mt-2 flex items-end justify-between">
                      <span className={`font-display text-3xl leading-none tabular-nums ${win ? "text-success" : ""}`}>{p.week}</span>
                      <span className="text-right text-[10px] text-muted-foreground">this week<br /><b className="text-foreground">{rg.lo}–{rg.hi}</b></span>
                    </div>
                    <div className="mt-2"><RangeStrip floor={rg.lo} mid={p.week} ceiling={rg.hi} max={maxHi} win={Boolean(win)} /></div>
                    {(p.posRank || p.projMove) ? (
                      <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold">
                        {p.posRank ? <span className="rounded-full bg-surface-2 px-2 py-0.5">{p.pos}{p.posRank} this week{p.rankMove ? <span className={p.rankMove > 0 ? "text-success" : "text-destructive"}> {p.rankMove > 0 ? "▲" : "▼"}{Math.abs(p.rankMove)}</span> : null}</span> : null}
                        {p.projMove ? <span className={`rounded-full px-2 py-0.5 ${p.projMove > 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>{p.projMove > 0 ? "+" : ""}{p.projMove} since Tue</span> : null}
                      </div>
                    ) : null}
                    <dl className="mt-2 space-y-0.5 text-[11px] text-muted-foreground">
                      <Row k="Matchup" v={mr ? `#${mr} of 32${mr <= 8 ? " · soft" : mr >= 25 ? " · tough" : ""}` : "—"} />
                      {p.pos !== "QB" && <Row k={p.pos === "RB" ? "Carry share" : "Target share"} v={dash(p.pos === "RB" ? u.carShare : u.tgtShare, "%")} />}
                      {p.pos !== "QB" && <Row k="Volume / game" v={p.pos === "RB" ? `${dash(u.car)} car · ${dash(u.tgt)} tgt` : `${dash(u.tgt)} targets`} />}
                      {(p.pos === "WR" || p.pos === "TE") && u.air != null && <Row k="Air-yard share" v={dash(u.air, "%")} />}
                      <Row k="Last 3 / season" v={`${dash(u.last3Ppr)} / ${p.ppg}`} />
                      <Row k="Boom rate" v={`${p.boom}%`} />
                      <Row k="Team total" v={imp === null ? "—" : `${imp} pts`} />
                      {ua != null && ub != null && <Row k="Usage vs last game" v={`${ua >= ub ? "+" : ""}${((ua - ub) * 100).toFixed(1)} pts`} />}
                      <Row k="Proj vs last week" v={p.trend ? `${p.trend > 0 ? "▲" : "▼"} ${Math.abs(p.trend)}` : "flat"} />
                    </dl>
                    <p className="mt-2 text-[11px] leading-snug">{startReason(p, u, mr)}</p>
                    {p.why && p.why.length > 0 && (
                      <div className="mt-2">
                        <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Why this number</p>
                        <div className="mt-1 flex flex-wrap gap-1">{p.why.map((x) => <span key={x} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px]">{x}</span>)}</div>
                      </div>
                    )}
                    {(kick || w) && <p className="mt-2 text-[10px] text-muted-foreground">{[kick, w ? (w.dome ? "Dome" : `${w.tempF ?? "—"}°F · ${w.windMph ?? "—"} mph wind${(w.precipPct ?? 0) >= 30 ? ` · ${w.precipPct}% precip` : ""}`) : null].filter(Boolean).join(" · ")}</p>}
                  </>
                );
              })()}
              {fl.map((f) => <p key={f} className="mt-1 text-[10px] font-semibold leading-snug text-warning">{f}</p>)}
            </div>
          );
        })}
      </div>

      {picked.length < 4 && (
        <div className="mb-3 grid gap-2">
          <PlayerPicker label={picked.length ? "Add another player" : "Add players to compare"} exclude={new Set(picked.map((p) => p.id))} onPick={(p) => set([...picked, p])} />
          {useMyTeam && roster.length > 0 && <PlayerPicker label="Add from my roster" from={roster} exclude={new Set(picked.map((p) => p.id))} onPick={(p) => set([...picked, p])} />}
        </div>
      )}

      {result?.pick && (
        <div className="mb-3 flex flex-wrap gap-2">
          <ShareButton onShare={() => void shareLabCard({ kicker: `Week ${pool.week} start/sit`, title: `Start ${result.pick?.name ?? ""}`, lines: result.order.map((p) => ({ left: p.name, right: String(p.week) })), footer: verdictText })} />
          <button type="button" onClick={() => void poll({ data: { kind: "start", question: `Who do I start: ${picked.map((p) => p.name).join(" or ")}?`, options: picked.map((p) => p.name), closesAt: picked.map((p) => p.kickoff).filter(Boolean).sort()[0] ?? null } }).then((r) => (r.friends === 0 ? toast.message("Poll saved, but none of your friends follow you back yet — only mutual follows get it.") : toast.success(r.friends ? `Sent to ${r.friends} friend${r.friends === 1 ? "" : "s"}` : "Poll saved"))).catch((e: Error) => toast.error(e.message))} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Users className="h-3.5 w-3.5" /> Ask friends to vote</button>
        </div>
      )}

      {picked.length < 2 && (
        <Card title="How we decide" right={<Why>Projection already includes matchup, injuries, usage and team scoring. Range is his 20th to 80th percentile game this season.</Why>}>
          <p className="text-[12px] text-muted-foreground">We rank by this week's projection, break close calls with ceiling, and show matchup rank, usage, team total and weather so you can see why. Confidence: High = clear gap, Toss-up = within about 7%.</p>
        </Card>
      )}

      {useMyTeam && roster.length > 0 && (
        <Card title="Lineup check">
          {swaps ? (
            swaps.gain > 0.3 ? (
              <>
                <p className="mb-2 text-sm">Make these swaps to gain about <b>{swaps.gain}</b> points:</p>
                {swaps.start.map((p, i) => <p key={p.id} className="text-sm">Start <b>{p.name}</b> ({p.week}){swaps.sit[i] ? <> over <b>{swaps.sit[i]!.name}</b> ({swaps.sit[i]!.week})</> : null}</p>)}
                <ActInLeague league={league} action={{ kind: "lineup" }} className="mt-2 inline-flex h-9 items-center gap-1 rounded-xl bg-lab px-3 text-xs font-semibold text-lab-foreground">Make these swaps in {league?.name ?? "your league"}</ActInLeague>
              </>
            ) : <p className="text-sm text-success">Your lineup already matches our best lineup.</p>
          ) : <BestLineup />}
        </Card>
      )}
    </ShareFrame>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-2"><dt>{k}</dt><dd className="text-right font-semibold text-foreground">{v}</dd></div>;
}

function BestLineup() {
  const { roster, slots } = useLab();
  const best = useMemo(() => lineupSwaps(roster, slots, []).best, [roster, slots]);
  return (
    <div className="divide-y divide-border">
      {best.slots.map((s, i) => s.player ? <PlayerLine key={i} p={s.player} sub={`${s.slot} · ${s.player.opp ? `vs ${s.player.opp}` : "bye"}`} right={<span className="font-display text-sm tabular-nums">{s.player.week}</span>} /> : <p key={i} className="py-2 text-xs text-destructive">{s.slot}: empty</p>)}
      <p className="pt-2 text-right text-xs text-muted-foreground">Projected total <b className="text-foreground">{best.total}</b></p>
    </div>
  );
}

/** A fresh, personal written take — regenerates on demand so it never reads the same. */
function TakeBox({ ids, facts, team, onTake }: { ids: string; facts: string; team: string | null; onTake: (t: string) => void }) {
  const write = useServerFn(startSitTake);
  const [n, setN] = useState(0);
  const q = useQuery({
    queryKey: ["lab-take", "reasoning-v2", ids, facts, team, n],
    queryFn: () => write({ data: { facts, team, fresh: n > 0 } }),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const take = q.data?.take;
  useEffect(() => { onTake(take ?? ""); }, [take, onTake]);
  if (!q.isFetching && !take) return null;
  return (
    <div className="mt-2 rounded-xl border border-lab/30 bg-lab/5 p-2.5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-lab"><Sparkles className="h-3 w-3" /> The take</p>
        <button type="button" onClick={() => setN((x) => x + 1)} disabled={q.isFetching} aria-label="New take" className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground disabled:opacity-50"><RefreshCw className={`h-3 w-3 ${q.isFetching ? "animate-spin" : ""}`} /> New take</button>
      </div>
      <p className="mt-1 text-[13px] leading-snug">{q.isFetching && !take ? <span className="text-muted-foreground">Thinking it over…</span> : take}</p>
    </div>
  );
}

/** Screenshot-ready comparison using the same loaded evidence and league projections. */
function ShotView({ order, first, conf, take, reasoning, evidence, week, mr, usage, onClose }: {
  order: LabPlayer[]; first: LabPlayer; conf: string | null; take: string; reasoning: string; evidence: StartSitEvidence[]; week: number;
  mr: (p: LabPlayer) => number | null; usage: (p: LabPlayer) => ReturnType<typeof usageSummary>; onClose: () => void;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    const active = document.activeElement;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", handleKey);
      if (active instanceof HTMLElement) active.focus();
    };
  }, [onClose]);
  const second = order[1];
  const maxRange = Math.max(...order.map((p) => weekRange(p).hi), 1);
  const gap = second ? Math.round((first.week - second.week) * 10) / 10 : null;
  const labels: Record<StartSitEvidence["kind"], string> = { volume: "Workload", matchup: "Opponent", reliability: "Consistency", availability: "Availability", weather: "Weather", sample: "Data coverage" };
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Start/Sit full screen comparison" className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain bg-background px-4 pb-[max(env(safe-area-inset-bottom),24px)] pt-[max(env(safe-area-inset-top),16px)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200">
      <div className="mx-auto w-full max-w-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-lab"><Sparkles className="h-3.5 w-3.5" /> BB Lab · Week {week}</p>
            <p className="mt-0.5 font-display text-xl uppercase">The start / sit call</p>
          </div>
          <Button autoFocus variant="secondary" size="icon" onClick={onClose} aria-label="Close comparison" title="Close comparison"><X /></Button>
        </div>

        <section className="relative border-b border-success/30 py-5 [html[data-design=premium]_&]:panel [html[data-design=premium]_&]:mb-3 [html[data-design=premium]_&]:border-success/40 [html[data-design=premium]_&]:px-4">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {first.headshot ? <img loading="lazy" decoding="async" src={first.headshot} alt={first.name} className="h-20 w-20 rounded-full bg-surface-2 object-cover ring-2 ring-success/60 sm:h-24 sm:w-24" /> : <div className="flex h-20 w-20 items-center justify-center rounded-full bg-surface-2 font-display text-2xl ring-2 ring-success/60">{first.pos}</div>}
              <span className="absolute -bottom-1 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-success text-success-foreground"><Crown className="h-4 w-4" /></span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase text-success">{conf === "Toss-up" ? "Slight lean" : "Recommended start"}</p>
              <h2 className="mt-1 break-words font-display text-3xl uppercase leading-none sm:text-4xl">{first.name}</h2>
              <p className="mt-2 text-xs text-muted-foreground">{first.pos} · {first.team} · {first.opp ? `vs ${first.opp}` : "Bye week"}</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold">
            {conf && <span className={`flex items-center gap-1.5 ${conf === "High" ? "text-success" : "text-warning"}`}><Target className="h-3.5 w-3.5" /> {conf === "Toss-up" ? "Close call" : `${conf} confidence`}</span>}
            {gap !== null && <span className="flex items-center gap-1 text-foreground"><ArrowUpRight className="h-3.5 w-3.5 text-success" />{gap > 0 ? "+" : ""}{gap.toFixed(1)} projected point edge</span>}
          </div>
          <div className="mt-4 border-l-2 border-lab pl-3">
            <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase text-lab"><Sparkles className="h-3 w-3" /> {take ? "The take" : "The reasoning"}</p>
            <p className="text-[13px] leading-relaxed">{take || reasoning}</p>
          </div>
        </section>

        <section className="py-4">
          <h3 className="mb-3 text-[10px] font-bold uppercase text-muted-foreground">Side by side · This week</h3>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {order.map((p, i) => {
              const rg = weekRange(p);
              return <article key={p.id} className={`min-w-0 overflow-hidden rounded-lg border ${i === 0 ? "border-success/40 bg-success/5" : "border-border bg-surface-1"}`}>
                <div className={`flex items-center justify-between border-b px-3 py-1.5 text-[9px] font-bold uppercase ${i === 0 ? "border-success/20 text-success" : "border-border text-muted-foreground"}`}><span>{i === 0 ? "Start" : `Alternative ${i}`}</span>{i === 0 ? <Crown className="h-3 w-3" /> : <span>#{i + 1}</span>}</div>
                <div className="p-3">
                  <div className="flex items-center gap-2">
                    {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-bold">{p.pos}</span>}
                    <div className="min-w-0"><p className="break-words text-xs font-bold leading-tight">{p.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{p.pos}{p.posRank ? ` #${p.posRank}` : ""} · {p.team}</p></div>
                  </div>
                  {p.injury && <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-warning"><ShieldAlert className="h-3 w-3 shrink-0" />{p.injury}</p>}
                  <div className="mt-3 flex items-baseline gap-1.5"><p className={`font-display text-4xl leading-none tabular-nums ${i === 0 ? "text-success" : "text-lab"}`}>{p.week}</p><span className="text-[10px] text-muted-foreground">pts</span></div>
                  <p className="mt-1 text-[9px] text-muted-foreground">Weekly projection</p>
                  <div className="my-2.5"><RangeStrip floor={rg.lo} mid={p.week} ceiling={rg.hi} max={maxRange} win={i === 0} /></div>
                  <div className="flex justify-between text-[10px] text-muted-foreground"><span>Low <b className="text-foreground">{rg.lo}</b></span><span>High <b className="text-foreground">{rg.hi}</b></span></div>
                  <p className="mt-2 border-t border-border pt-2 text-[10px] text-muted-foreground">{p.opp ? `vs ${p.opp}` : "Bye week"}</p>
                </div>
              </article>;
            })}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">Model range, not a guaranteed floor or ceiling. Projections retain the selected scoring; historical averages below use PPR.</p>
          <div className="mt-4 overflow-hidden rounded-lg border border-border">
            <div className="grid grid-cols-[minmax(0,1.2fr)_repeat(2,minmax(0,1fr))] gap-2 bg-surface-2 px-3 py-2 text-[10px] font-bold">
              <span className="text-muted-foreground">Key comparison</span><span className="break-words text-right text-success">{first.name}</span><span className="break-words text-right text-lab">{second?.name ?? "—"}</span>
            </div>
            {[
              { label: "Recent workload / game", value: (p: LabPlayer) => { const u = usage(p); return p.pos === "RB" ? `${dash(u.car)} carries` : ["WR", "TE"].includes(p.pos) ? `${dash(u.tgt)} targets` : "—"; } },
              { label: "Share of team workload", value: (p: LabPlayer) => { const u = usage(p); return p.pos === "RB" ? dash(u.carShare, "% carries") : ["WR", "TE"].includes(p.pos) ? dash(u.tgtShare, "% targets") : "—"; } },
              { label: "Last 3 games · PPR / game", value: (p: LabPlayer) => dash(usage(p).last3Ppr) },
              { label: "Season · PPR / game", value: (p: LabPlayer) => String(p.ppg) },
              { label: "Opponent ease · 1 easiest", value: (p: LabPlayer) => mr(p) == null ? "—" : `#${mr(p)} / 32` },
            ].map((row) => <div key={row.label} className="grid grid-cols-[minmax(0,1.2fr)_repeat(2,minmax(0,1fr))] items-center gap-2 border-t border-border px-3 py-2 text-[11px]"><span className="text-muted-foreground">{row.label}</span><span className="text-right font-semibold tabular-nums">{row.value(first)}</span><span className="text-right font-semibold tabular-nums">{second ? row.value(second) : "—"}</span></div>)}
          </div>
          {order.length > 2 && <p className="mt-2 text-[10px] text-muted-foreground">Key comparison shows the top two options.</p>}
        </section>

        {evidence.length > 0 && <section className="border-t border-border py-4">
          <h3 className="mb-3 text-[10px] font-bold uppercase text-muted-foreground">What drives the decision</h3>
          <div className="space-y-3">{evidence.map((e, i) => <div key={`${e.kind}-${i}`} className="flex items-start gap-2.5">
            <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${e.favors === "pick" ? "bg-success/15 text-success" : e.favors === "alternative" ? "bg-lab/15 text-lab" : "bg-warning/15 text-warning"}`}>{e.favors === "pick" ? <Check className="h-3.5 w-3.5" /> : e.favors === "alternative" ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}</span>
            <div className="min-w-0"><p className="text-[11px] font-bold">{labels[e.kind]} <span className="font-normal text-muted-foreground">· {e.favors === "pick" ? "Supports the start" : e.favors === "alternative" ? "Alternative’s edge" : "Keep in mind"}</span></p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{e.text}</p></div>
          </div>)}</div>
        </section>}
        <footer className="flex items-center justify-between gap-3 border-t border-border py-3 text-[9px] text-muted-foreground"><span className="flex items-center gap-1"><Clock3 className="h-3 w-3" /> Week {week} · BB Lab</span><span>bbsports.app/lab</span></footer>
      </div>
    </div>, document.body,
  );
}
