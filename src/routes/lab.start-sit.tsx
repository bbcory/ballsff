import { useMemo } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Users } from "lucide-react";
import { toast } from "sonner";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { matchupRanks, startReason, usageSummary, dash } from "@/lib/lab-boards";
import { Card, Loading, MatchupDot, PageTitle, PlayerLine, PlayerPicker, ShareButton, Verdict, Why, shareLabCard } from "@/components/lab/lab-ui";
import { createLabPoll } from "@/lib/lab.functions";
import { lineupSwaps, myTeam, startSit, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/start-sit")({
  validateSearch: (s: Record<string, unknown>) => ({ ids: typeof s["ids"] === "string" ? s["ids"] : undefined }),
  head: () => ({
    meta: [
      { title: "Start/Sit & Lineup Check — Lab | BB Sports" },
      { name: "description", content: "Compare players for this week and check whether your lineup is the best one." },
      { property: "og:title", content: "Start/Sit & Lineup Check — Lab" },
      { property: "og:description", content: "Who to start this week, with floor, ceiling and matchup." },
    ],
  }),
  component: StartSitPage,
});

function StartSitPage() {
  const { pool, poolLoading, byId, roster, slots, league } = useLab();
  const { ids } = Route.useSearch();
  const navigate = useNavigate();
  const poll = useServerFn(createLabPoll);
  const intel = useLabIntel().data ?? null;
  const ranks = useMemo(() => matchupRanks(intel), [intel]);
  const picked = (ids ?? "").split(",").filter(Boolean).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const set = (list: LabPlayer[]) => void navigate({ to: "/lab/start-sit", search: { ids: list.map((p) => p.id).join(",") || undefined }, replace: true });
  const result = picked.length >= 2 ? startSit(picked) : null;
  const team = myTeam(league);
  const swaps = useMemo(() => (roster.length && team?.starters.length ? lineupSwaps(roster, slots, team.starters) : null), [roster, slots, team]);

  if (poolLoading || !pool) return <Loading />;
  return (
    <div>
      <PageTitle title="Start / Sit" sub={`Week ${pool.week} projections in your scoring.`} />
      <Card title="Compare players" right={<Why>Projection is our weekly number (matchup, injuries and usage built in). Floor and ceiling are his 20th and 80th percentile games this season.</Why>}>
        <div className="divide-y divide-border">
          {(result?.order ?? picked).map((p, i) => (
            <PlayerLine key={p.id} p={p} onRemove={() => set(picked.filter((x) => x.id !== p.id))}
              sub={<span className="inline-flex items-center gap-1">{p.pos} · {p.opp ? `vs ${p.opp}` : "bye"} <MatchupDot grade={p.matchup} />{p.kickoff ? ` · ${new Date(p.kickoff).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : ""}</span>}
              right={<span className="text-right"><span className={`block font-display text-base tabular-nums ${result && i === 0 ? "text-success" : ""}`}>{p.week}</span><span className="text-[10px] text-muted-foreground">{p.floor}–{p.ceiling}</span></span>} />
          ))}
        </div>
        {picked.length >= 2 && (
          <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${picked.length}, minmax(0, 1fr))` }}>
            {(result?.order ?? picked).map((p, i) => {
              const u = usageSummary(intel?.usage[p.id]);
              const mr = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
              return (
                <div key={p.id} className={`rounded-xl border p-2 ${result && i === 0 ? "border-success/50 bg-success/5" : "border-border bg-surface-2"}`}>
                  <p className="truncate text-[11px] font-bold">{p.name.split(" ").slice(-1)[0]}</p>
                  <p className="font-display text-2xl leading-none tabular-nums">{p.week}</p>
                  <dl className="mt-1.5 space-y-0.5 text-[10px] text-muted-foreground">
                    <div className="flex justify-between"><dt>Matchup</dt><dd className="font-semibold text-foreground">{mr ? `#${mr}` : "—"}</dd></div>
                    <div className="flex justify-between"><dt>{p.pos === "RB" ? "Carry %" : "Tgt %"}</dt><dd className="font-semibold text-foreground">{dash(p.pos === "RB" ? u.carShare : u.tgtShare, "%")}</dd></div>
                    <div className="flex justify-between"><dt>Last 3</dt><dd className="font-semibold text-foreground">{dash(u.last3Ppr)}</dd></div>
                  </dl>
                  <p className="mt-1.5 text-[10px] leading-snug">{startReason(p, u, mr)}</p>
                </div>
              );
            })}
          </div>
        )}
        {picked.length < 4 && <div className="mt-2"><PlayerPicker label={picked.length ? "Add another player" : "Add players to compare"} from={roster.length ? roster : undefined} exclude={new Set(picked.map((p) => p.id))} onPick={(p) => set([...picked, p])} /></div>}
      </Card>
      {result?.pick && (
        <>
          <Verdict tone={result.close ? "ok" : "good"} title={`Start ${result.pick.name}`}>{result.line}</Verdict>
          <div className="mb-3 flex flex-wrap gap-2">
            <ShareButton onShare={() => void shareLabCard({ kicker: `Week ${pool.week} start/sit`, title: `Start ${result.pick!.name}`, lines: result.order.map((p) => ({ left: p.name, right: String(p.week) })), footer: result.line })} />
            <button type="button" onClick={() => void poll({ data: { kind: "start", question: `Who do I start: ${picked.map((p) => p.name).join(" or ")}?`, options: picked.map((p) => p.name), closesAt: picked.map((p) => p.kickoff).filter(Boolean).sort()[0] ?? null } }).then(() => toast.success("Poll sent to your friends")).catch((e: Error) => toast.error(e.message))} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Users className="h-3.5 w-3.5" /> Ask friends to vote</button>
          </div>
        </>
      )}
      {roster.length > 0 && (
        <Card title="Lineup check">
          {swaps ? (
            swaps.gain > 0.3 ? (
              <>
                <p className="mb-2 text-sm">Make these swaps to gain about <b>{swaps.gain}</b> points:</p>
                {swaps.start.map((p, i) => <p key={p.id} className="text-sm">Start <b>{p.name}</b> ({p.week}){swaps.sit[i] ? <> over <b>{swaps.sit[i]!.name}</b> ({swaps.sit[i]!.week})</> : null}</p>)}
              </>
            ) : <p className="text-sm text-success">Your lineup already matches our best lineup.</p>
          ) : (
            <p className="mb-2 text-xs text-muted-foreground">Our best lineup for your roster this week:</p>
          )}
          {!swaps && <BestLineup />}
        </Card>
      )}
    </div>
  );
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
