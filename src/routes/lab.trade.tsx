import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Scale, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useLab } from "@/components/lab/lab-context";
import { Card, GradeChip, Loading, PageTitle, PlayerLine, PlayerPicker, Segmented, ShareButton, Verdict, Why, shareLabCard } from "@/components/lab/lab-ui";
import { bumpLabTrending, createLabPoll } from "@/lib/lab.functions";
import { checkTrade, findTrades, makeFair, myTeam, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/trade")({
  validateSearch: (s: Record<string, unknown>) => ({
    give: typeof s["give"] === "string" ? s["give"] : undefined,
    get: typeof s["get"] === "string" ? s["get"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Trade Calculator & Finder — Lab | BB Sports" },
      { name: "description", content: "Check if a fantasy trade is fair, see how it changes your lineup, and find deals both teams accept." },
      { property: "og:title", content: "Trade Calculator & Finder — Lab" },
      { property: "og:description", content: "Fair-trade verdicts, lineup impact and realistic trade ideas." },
    ],
  }),
  component: TradePage,
});

function TradePage() {
  const [tab, setTab] = useState<"calc" | "finder" | "saved">("calc");
  return (
    <div>
      <PageTitle title="Trade" sub="Is it fair, does it help you, and what else could you get?" />
      <Segmented value={tab} onChange={setTab} options={[{ value: "calc", label: "Calculator" }, { value: "finder", label: "Trade finder" }, { value: "saved", label: "Saved" }]} />
      {tab === "calc" ? <Calculator /> : tab === "finder" ? <Finder /> : <Saved />}
    </div>
  );
}

function ids(s?: string) {
  return (s ?? "").split(",").filter(Boolean);
}

function Calculator() {
  const { pool, poolLoading, byId, roster, slots, league, leagueKey } = useLab();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const bump = useServerFn(bumpLabTrending);
  const poll = useServerFn(createLabPoll);
  const give = ids(search.give).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const get = ids(search.get).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const set = (g: LabPlayer[], r: LabPlayer[]) => void navigate({ to: "/lab/trade", search: { give: g.map((p) => p.id).join(",") || undefined, get: r.map((p) => p.id).join(",") || undefined }, replace: true });
  const team = myTeam(league);
  const used = new Set([...give, ...get].map((p) => p.id));
  const others = useMemo(() => (league?.teams ?? []).filter((t) => t.id !== team?.id), [league, team]);
  const partner = others.find((t) => get.some((p) => t.playerIds.includes(p.id)));

  const check = useMemo(() => (pool && give.length && get.length ? checkTrade(roster.length ? roster : give, give, get, slots, pool.weeksLeft) : null), [pool, give, get, roster, slots]);
  const tradeKey = [...give.map((p) => p.id)].sort().join("+") + ">" + [...get.map((p) => p.id)].sort().join("+");
  useEffect(() => {
    if (!check) return;
    const t = setTimeout(() => void bump({ data: { kind: "trade", key: tradeKey, label: `${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}` } }).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [tradeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (poolLoading || !pool) return <Loading />;

  const gap = check ? Math.abs(check.getValue - check.giveValue) : 0;
  const fairFrom = check && check.favors === "me" ? roster.filter((p) => !used.has(p.id)) : check && check.favors === "them" && partner ? partner.playerIds.map((id) => byId.get(id)).filter(Boolean) as LabPlayer[] : [];
  const fairPicks = check && check.favors ? makeFair(gap, fairFrom, used) : [];

  const save = async () => {
    if (!user) return;
    const { error } = await supabase.from("lab_saved_trades").insert({ user_id: user.id, lab_team_key: leagueKey ?? "", label: `${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}`, give: give.map((p) => p.id), get: get.map((p) => p.id) });
    if (error) toast.error("Couldn't save that trade.");
    else { toast.success("Trade saved"); void qc.invalidateQueries({ queryKey: ["lab", "saved"] }); }
  };

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="You give">
          <div className="divide-y divide-border">{give.map((p) => <PlayerLine key={p.id} p={p} right={<GradeChip score={p.value} />} onRemove={() => set(give.filter((x) => x.id !== p.id), get)} />)}</div>
          <div className="mt-2"><PlayerPicker label="Add a player you give" from={roster.length ? roster : undefined} exclude={used} onPick={(p) => set([...give, p], get)} /></div>
        </Card>
        <Card title={partner ? `You get · ${partner.name}` : "You get"}>
          <div className="divide-y divide-border">{get.map((p) => <PlayerLine key={p.id} p={p} right={<GradeChip score={p.value} />} onRemove={() => set(give, get.filter((x) => x.id !== p.id))} />)}</div>
          <div className="mt-2"><PlayerPicker label="Add a player you get" exclude={new Set([...used, ...roster.map((p) => p.id)])} from={partner ? partner.playerIds.map((id) => byId.get(id)).filter(Boolean) as LabPlayer[] : undefined} onPick={(p) => set(give, [...get, p])} /></div>
        </Card>
      </div>

      {!check && <p className="py-4 text-center text-sm text-muted-foreground">Add at least one player to each side.</p>}

      {check && (
        <>
          <Verdict tone={check.favors === "them" ? "bad" : check.favors === "me" ? "good" : "ok"} title={check.headline}>
            <span className="font-semibold text-foreground">{check.verdict}</span> · you get {check.myShare}% of the value
          </Verdict>
          <Card title={<span className="inline-flex items-center gap-1"><Scale className="h-3.5 w-3.5" /> Fairness</span>} right={<Why>Value is each player's points above a replacement player you could find on waivers, for the rest of the season. Extra pieces in a package count less, so two average players don't automatically beat one star.</Why>}>
            <div className="flex h-3 overflow-hidden rounded-full bg-surface-2">
              <div className="bg-lab" style={{ width: `${check.myShare}%` }} />
              <div className="bg-muted-foreground/40" style={{ width: `${100 - check.myShare}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>You get {check.getValue}</span><span>You give {check.giveValue}</span></div>
          </Card>
          <Card title="What it does to your team" right={!roster.length ? <span className="text-[10px] text-muted-foreground">Add your team for exact numbers</span> : null}>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Stat label="Lineup / week" before={check.lineupBefore} after={check.lineupAfter} />
              <Stat label="Rest of season" before={check.rosBefore} after={check.rosAfter} />
              <Stat label="Playoffs (15–17)" before={check.playoffBefore} after={check.playoffAfter} />
            </div>
            <ul className="mt-3 space-y-1 text-sm">{check.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>
          </Card>
          {fairPicks.length > 0 && (
            <Card title="Make it fair">
              <p className="mb-1 text-xs text-muted-foreground">{check.favors === "me" ? "To make this fair for them, you could add:" : "Ask them to add one of these:"}</p>
              <div className="divide-y divide-border">
                {fairPicks.map((p) => (
                  <PlayerLine key={p.id} p={p} right={<button type="button" onClick={() => (check.favors === "me" ? set([...give, p], get) : set(give, [...get, p]))} className="h-8 rounded-lg bg-lab px-3 text-xs font-semibold text-lab-foreground">Add</button>} />
                ))}
              </div>
            </Card>
          )}
          <div className="flex flex-wrap gap-2">
            <ShareButton onShare={() => void shareLabCard({ kicker: `Trade check · ${check.verdict}`, title: check.headline, lines: [...give.map((p) => ({ left: `Give: ${p.name}`, right: String(p.value) })), ...get.map((p) => ({ left: `Get: ${p.name}`, right: String(p.value) }))], footer: `You'd get ${check.myShare}% of the value. ${check.reasons[0] ?? ""}` })} />
            <button type="button" onClick={() => void save()} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Bookmark className="h-3.5 w-3.5" /> Save</button>
            <button type="button" onClick={() => void poll({ data: { kind: "trade", question: `Should I trade ${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}?`, options: ["Accept", "Decline"] } }).then(() => toast.success("Sent to your friends")).catch((e: Error) => toast.error(e.message))} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Users className="h-3.5 w-3.5" /> Ask friends</button>
          </div>
        </>
      )}
      {others.length === 0 && league && <p className="mt-3 text-xs text-muted-foreground">Manual teams compare against any player in the pool.</p>}
    </div>
  );
}

function Stat({ label, before, after }: { label: string; before: number; after: number }) {
  const d = Math.round((after - before) * 10) / 10;
  return (
    <div className="rounded-xl bg-surface-2 p-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`font-display text-lg tabular-nums ${d > 0.4 ? "text-success" : d < -0.4 ? "text-destructive" : ""}`}>{d > 0 ? "+" : ""}{d}</p>
      <p className="text-[10px] text-muted-foreground">{before} → {after}</p>
    </div>
  );
}

function Finder() {
  const { pool, poolLoading, roster, slots, league, byId } = useLab();
  const navigate = useNavigate();
  const [target, setTarget] = useState<LabPlayer | null>(null);
  const [move, setMove] = useState<LabPlayer | null>(null);
  const team = myTeam(league);
  const others = useMemo(() => (league?.teams ?? []).filter((t) => t.id !== team?.id).map((t) => ({ id: t.id, name: t.name, roster: t.playerIds.map((id) => byId.get(id)).filter(Boolean) as LabPlayer[] })), [league, team, byId]);
  const ideas = useMemo(() => (roster.length && others.length ? findTrades(roster, others, slots, { ...(target ? { target: target.id } : {}), ...(move ? { move: move.id } : {}), limit: 20 }) : []), [roster, others, slots, target, move]);
  if (poolLoading || !pool) return <Loading />;
  if (!league || league.provider === "manual" || !roster.length) return <Verdict tone="ok" title="Connect a league to find trades">The finder checks every other team's roster, so it needs a BB, Sleeper or ESPN league.</Verdict>;
  const theirs = others.flatMap((t) => t.roster);
  return (
    <div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Card title="Player I want">{target ? <PlayerLine p={target} onRemove={() => setTarget(null)} /> : <PlayerPicker label="Pick a target (optional)" from={theirs} onPick={setTarget} />}</Card>
        <Card title="Player I'd move">{move ? <PlayerLine p={move} onRemove={() => setMove(null)} /> : <PlayerPicker label="Pick one to move (optional)" from={roster} onPick={setMove} />}</Card>
      </div>
      <Verdict tone="ok" title={ideas.length ? `${ideas.length} deals that help you` : "No clean deals right now"}>Only shows trades within about 12% on value where the other team's lineup doesn't get worse.</Verdict>
      <div className="space-y-2">
        {ideas.map((i, k) => (
          <button key={k} type="button" onClick={() => void navigate({ to: "/lab/trade", search: { give: i.give.map((p) => p.id).join(","), get: i.get.map((p) => p.id).join(",") } })} className="w-full rounded-2xl border border-border bg-surface-1 p-3 text-left">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>With {i.teamName}</span><span className="font-bold text-success">+{i.myGain} pts/wk for you</span></div>
            <p className="mt-1 text-sm"><span className="text-muted-foreground">Give</span> <b>{i.give.map((p) => p.name).join(" + ")}</b></p>
            <p className="text-sm"><span className="text-muted-foreground">Get</span> <b>{i.get.map((p) => p.name).join(" + ")}</b></p>
            <p className="mt-1 text-[11px] text-muted-foreground">Their lineup: {i.theirGain >= 0 ? "+" : ""}{i.theirGain} pts/wk</p>
          </button>
        ))}
      </div>
    </div>
  );
}

function Saved() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lab", "saved"], queryFn: async () => (await supabase.from("lab_saved_trades").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [] });
  if (q.isLoading) return <Loading />;
  if (!q.data?.length) return <p className="py-8 text-center text-sm text-muted-foreground">Saved trades show up here.</p>;
  return (
    <div className="space-y-2">
      {q.data.map((t) => (
        <div key={t.id} className="flex items-center gap-2 rounded-2xl border border-border bg-surface-1 p-3">
          <button type="button" className="min-w-0 flex-1 text-left text-sm" onClick={() => void navigate({ to: "/lab/trade", search: { give: (t.give as string[]).join(","), get: (t.get as string[]).join(",") } })}>
            <span className="block truncate font-semibold">{t.label}</span>
            <span className="text-[11px] text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</span>
          </button>
          <button type="button" aria-label="Delete" onClick={() => void supabase.from("lab_saved_trades").delete().eq("id", t.id).then(() => qc.invalidateQueries({ queryKey: ["lab", "saved"] }))} className="flex h-8 w-8 items-center justify-center text-muted-foreground"><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}
