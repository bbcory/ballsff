import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Crown, Lock } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { KEEPER_RULE_LABEL, type KeeperCostRule } from "@/lib/keepers";
import { keeperPlannerQuery, saveKeepers, setKeeperRules } from "@/lib/growth.functions";

export const Route = createFileRoute("/_league/keepers")({
  head: () => ({
    meta: [
      { title: "Keeper planner — BB Sports" },
      { name: "description", content: "Who to keep, what each keeper costs and where they'd go in next year's draft." },
      { property: "og:title", content: "Keeper planner — BB Sports" },
      { property: "og:description", content: "Who to keep, what each keeper costs and where they'd go in next year's draft." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: KeepersPage,
});

const VERDICT = { keep: { label: "Keep", tone: "bg-success/15 text-success" }, maybe: { label: "Maybe", tone: "bg-warning/15 text-warning" }, pass: { label: "Let go", tone: "bg-surface-2 text-muted-foreground" } } as const;

function KeepersPage() {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(keeperPlannerQuery(activeLeagueId));
  const qc = useQueryClient();
  const d = q.data;
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (d) setPicked(d.mine); }, [d]);

  if (q.isLoading) return <p className="panel mx-3 my-4 px-4 py-10 text-center text-sm text-muted-foreground">Working out your keepers…</p>;
  if (!d) return <p className="panel mx-3 my-4 px-4 py-10 text-center text-sm text-muted-foreground">Couldn't load the keeper planner.</p>;

  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= d.keeperCount ? cur : [...cur, id]));
  const save = async () => {
    if (!activeLeagueId) return;
    setBusy(true);
    try { await saveKeepers({ data: { leagueId: activeLeagueId, playerIds: picked } }); await qc.invalidateQueries({ queryKey: ["keepers", activeLeagueId] }); toast.success("Keepers saved."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
    finally { setBusy(false); }
  };
  const byTeam = new Map<string, typeof d.league>();
  for (const k of d.league) byTeam.set(k.teamName, [...(byTeam.get(k.teamName) ?? []), k]);

  return (
    <>
      <PageHeader eyebrow="Off-season" title="Keeper planner" description={d.isKeeperLeague ? `Keep up to ${d.keeperCount} for ${d.season}. ${d.rule === "free" ? "Keepers are free." : `A keeper costs ${d.rule === "round_minus_one" ? "one round earlier than" : "the round"} he was drafted; pickups cost your last pick.`}` : "This league isn't a keeper league — here's who would be worth keeping anyway."} />
      <div className="space-y-3 px-3 pb-6">
        {d.locked && <p className="panel flex items-center gap-2 px-3 py-2 text-[12px] text-muted-foreground"><Lock className="h-4 w-4" />Keepers locked when the draft started.</p>}
        {d.isCommish && d.isKeeperLeague && <RulesCard leagueId={activeLeagueId!} count={d.keeperCount} rule={d.rule} />}

        <section className="panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Crown className="h-4 w-4 text-primary" />
            <p className="flex-1 text-[13px] font-bold">Your roster, best value first</p>
            {d.isKeeperLeague && <span className="num text-[12px] text-muted-foreground">{picked.length}/{d.keeperCount}</span>}
          </div>
          {d.advice.length === 0 && <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">No roster to plan from yet.</p>}
          <div className="divide-y divide-border">
            {d.advice.map((a) => {
              const on = picked.includes(a.playerId);
              return (
                <button key={a.playerId} type="button" disabled={!d.isKeeperLeague || d.locked} onClick={() => toggle(a.playerId)}
                  className={`flex w-full items-start gap-2 px-3 py-2.5 text-left disabled:cursor-default ${on ? "bg-primary/10" : ""}`}>
                  {a.headshot ? <img loading="lazy" decoding="async" src={a.headshot} alt="" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-full bg-surface-2" />}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5"><span className="truncate text-[13px] font-bold">{a.name}</span><span className="text-[11px] text-muted-foreground">{a.position}{a.team ? ` · ${a.team}` : ""}</span></span>
                    <span className="block text-[11px] leading-snug text-muted-foreground">{a.why}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${VERDICT[a.verdict].tone}`}>{VERDICT[a.verdict].label}</span>
                    <span className="num text-[10px] text-muted-foreground">{a.cost ? `Rd ${a.cost}` : "Free"}{a.expectedRound ? ` → Rd ${a.expectedRound}` : ""}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {d.isKeeperLeague && !d.locked && d.myTeamId && (
            <div className="border-t border-border p-3"><Button className="h-11 w-full" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : `Save ${picked.length} keeper${picked.length === 1 ? "" : "s"}`}</Button></div>
          )}
        </section>

        {d.isKeeperLeague && (
          <section className="panel p-3">
            <p className="text-[13px] font-bold">League keepers</p>
            {byTeam.size === 0 && <p className="mt-1 text-[12px] text-muted-foreground">Nobody has picked keepers yet.</p>}
            <div className="mt-2 space-y-2">
              {[...byTeam.entries()].map(([team, ks]) => (
                <div key={team}>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{team}</p>
                  <p className="text-[12px]">{ks.map((k) => `${k.name} (${k.position}${k.costRound ? `, Rd ${k.costRound}` : ""})`).join(" · ")}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] text-muted-foreground">When the draft starts, each keeper fills his team's pick in his cost round (earlier if that round's already used), and everyone else goes back in the pool.</p>
          </section>
        )}
        <Link to="/dynasty-rankings" className="block px-1 text-[12px] font-semibold text-primary">Rookie and dynasty rankings →</Link>
      </div>
    </>
  );
}

function RulesCard({ leagueId, count, rule }: { leagueId: string; count: number; rule: KeeperCostRule }) {
  const qc = useQueryClient();
  const [n, setN] = useState(count);
  const [r, setR] = useState<KeeperCostRule>(rule);
  const save = async () => {
    try { await setKeeperRules({ data: { leagueId, keeperCount: n, keeperCost: r } }); await qc.invalidateQueries({ queryKey: ["keepers", leagueId] }); toast.success("Keeper rules saved."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save."); }
  };
  return (
    <section className="panel space-y-2 p-3">
      <p className="text-[13px] font-bold">Keeper rules (commissioner)</p>
      <label className="flex items-center gap-2 text-[12px]">Keepers per team
        <select value={n} onChange={(e) => setN(Number(e.target.value))} className="h-8 rounded border border-border bg-surface-2 px-2">{Array.from({ length: 11 }, (_, i) => <option key={i} value={i}>{i}</option>)}</select>
      </label>
      <select value={r} onChange={(e) => setR(e.target.value as KeeperCostRule)} className="h-9 w-full rounded border border-border bg-surface-2 px-2 text-[12px]">
        {(Object.keys(KEEPER_RULE_LABEL) as KeeperCostRule[]).map((k) => <option key={k} value={k}>{KEEPER_RULE_LABEL[k]}</option>)}
      </select>
      <Button size="sm" onClick={() => void save()}>Save rules</Button>
    </section>
  );
}
