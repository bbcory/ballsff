import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AskBallerButton } from "@/components/baller/ask-button";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, ChevronDown, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { MirrorBar } from "@/components/charts/kit";
import { Card, GradeChip, GradeLegend, InjuryTag, Loading, PageTitle, PlayerLine, PlayerPicker, Segmented, ShareButton, TeamToggle, Verdict, Why, shareLabCard } from "@/components/lab/lab-ui";
import { bumpLabTrending, createLabPoll } from "@/lib/lab.functions";
import { checkTrade, findTrades, makeFair, myTeam, packageValue, playoffLabel, tradeVerdict, type LabPlayer } from "@/lib/lab";
import { availability, depthChart, type RoleInfo } from "@/lib/player-context";
import { playerPhotoSources } from "@/lib/player-photo";
import { ActInLeague } from "@/components/lab/league-actions";
import { TradeImageDialog } from "@/components/trade/trade-image-dialog";
import type { TradeCardPlayer } from "@/lib/trade-card";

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
  const { useMyTeam, roster } = useLab();
  const [tab, setTab] = useState<"calc" | "finder" | "saved">("calc");
  const personal = useMyTeam && roster.length > 0;
  return (
    <div>
      <PageTitle title="Trade calculator" sub="Add players to both sides. We grade value, rest-of-season and playoff points, and the risks." />
      <TeamToggle what="your lineup" />
      {personal ? <AskBallerButton variant="bar" className="mb-3" question="Who should I be trying to trade for on my team?" label="Ask Big Baller who to target" /> : null}
      <Segmented value={tab === "finder" && !personal ? "calc" : tab} onChange={setTab} options={[{ value: "calc", label: "Calculator" }, ...(personal ? [{ value: "finder" as const, label: "Ideas" }] : []), { value: "saved", label: "Saved" }]} />
      {tab === "calc" || (tab === "finder" && !personal) ? <Calculator /> : tab === "finder" ? <Finder /> : <Saved />}
    </div>
  );
}

function ids(s?: string) {
  return (s ?? "").split(",").filter(Boolean);
}

function sideStats(list: LabPlayer[], weeksLeft: number, roles: Map<string, RoleInfo>) {
  const ros = Math.round(list.reduce((a, p) => a + p.perWeek * weeksLeft, 0));
  const playoffs = Math.round(list.reduce((a, p) => a + p.playoffTotal, 0) * 10) / 10;
  const risks: string[] = [];
  for (const p of list) {
    const av = availability(p.injury);
    if (av === "long") risks.push(`${p.name} is on IR — weeks away.`);
    else if (av === "out") risks.push(`${p.name} is out this week.`);
    else if (av === "questionable") risks.push(`${p.name} is questionable.`);
    const r = roles.get(p.id);
    if (r?.fillIn) risks.push(`${p.name} is a fill-in; his role shrinks when ${r.lead?.name ?? "the starter"} returns.`);
    if (p.pos === "K" || p.pos === "DEF") risks.push(`${p.name}: kickers and defenses are easy to replace off waivers.`);
    if (p.schedule >= 70) risks.push(`${p.name} has an easy playoff schedule.`);
    else if (p.schedule <= 30) risks.push(`${p.name} has a hard playoff schedule.`);
  }
  return { ros, playoffs, risks };
}

function Calculator() {
  const { pool, poolLoading, byId, roster, slots, league, leagueKey, useMyTeam } = useLab();
  const intel = useLabIntel().data ?? null;
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const qc = useQueryClient();
  const bump = useServerFn(bumpLabTrending);
  const poll = useServerFn(createLabPoll);
  const [open, setOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const roles = useMemo(() => (pool ? depthChart(pool.players, intel?.usage) : new Map<string, RoleInfo>()), [pool, intel]);
  const give = ids(search.give).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const get = ids(search.get).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
  const set = (g: LabPlayer[], r: LabPlayer[]) => void navigate({ to: "/lab/trade", search: { give: g.map((p) => p.id).join(",") || undefined, get: r.map((p) => p.id).join(",") || undefined }, replace: true });
  const personal = useMyTeam && roster.length > 0;
  const team = myTeam(league);
  const used = new Set([...give, ...get].map((p) => p.id));
  const others = useMemo(() => (league?.teams ?? []).filter((t) => t.id !== team?.id), [league, team]);
  const partner = personal ? others.find((t) => get.some((p) => t.playerIds.includes(p.id))) : undefined;

  const gv = packageValue(give), tv = packageValue(get);
  const total = gv + tv;
  const ready = give.length > 0 && get.length > 0;
  const getShare = total > 0 ? Math.round((tv / total) * 100) : 50;
  const gap = total > 0 ? (tv - gv) / total : 0;
  const verdict = tradeVerdict(gap);
  const favors = verdict === "Fair" ? null : gap > 0 ? "get" : "give";
  const lineup = useMemo(() => (pool && personal && ready ? checkTrade(roster, give, get, slots, pool.weeksLeft) : null), [pool, personal, ready, roster, give, get, slots]);
  const tradeKey = [...give.map((p) => p.id)].sort().join("+") + ">" + [...get.map((p) => p.id)].sort().join("+");
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => void bump({ data: { kind: "trade", key: tradeKey, label: `${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}` } }).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [tradeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (poolLoading || !pool) return <Loading />;
  const labelGive = personal ? "You give" : "Team A sends";
  const labelGet = personal ? (partner ? `You get · ${partner.name}` : "You get") : "Team B sends";
  const sg = sideStats(give, pool.weeksLeft, roles), sr = sideStats(get, pool.weeksLeft, roles);
  const winner = favors === "get" ? (personal ? "You" : "Team A") : favors === "give" ? (personal ? "They" : "Team B") : null;
  const headline = !ready ? "" : verdict === "Fair" ? "Fair trade — about even value." : `${winner} win${winner === "You" || winner === "They" ? "" : "s"} this trade (${verdict.toLowerCase()}).`;
  const absGap = Math.abs(tv - gv);
  const fixFrom = favors === "get"
    ? (personal ? roster : pool.players)
    : partner ? (partner.playerIds.map((id) => byId.get(id)).filter(Boolean) as LabPlayer[]) : pool.players;
  const fairPicks = ready && favors ? makeFair(absGap, fixFrom.filter((p) => p.pos !== "K" && p.pos !== "DEF" && availability(p.injury) !== "long"), used, 4) : [];

  const save = async () => {
    if (!user) return;
    const { error } = await supabase.from("lab_saved_trades").insert({ user_id: user.id, lab_team_key: leagueKey ?? "", label: `${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}`, give: give.map((p) => p.id), get: get.map((p) => p.id) });
    if (error) toast.error("Couldn't save that trade.");
    else { toast.success("Trade saved"); void qc.invalidateQueries({ queryKey: ["lab", "saved"] }); }
  };

  // Computer (desk:): the two sides stay on the left, the grade and details on the right.
  return (
    <div className="desk:grid desk:grid-cols-2 desk:items-start desk:gap-5">
      <div className="grid grid-cols-2 gap-2 desk:sticky desk:top-3">
        <Side title={labelGive} list={give} roles={roles} total={gv} winning={favors === "give"} onRemove={(p) => set(give.filter((x) => x.id !== p.id), get)}
          picker={<PlayerPicker label="Add player" from={personal ? roster : undefined} exclude={used} onPick={(p) => set([...give, p], get)} />} />
        <Side title={labelGet} list={get} roles={roles} total={tv} winning={favors === "get"} onRemove={(p) => set(give, get.filter((x) => x.id !== p.id))}
          picker={<PlayerPicker label="Add player" exclude={new Set([...used, ...(personal ? roster.map((p) => p.id) : [])])} from={partner ? partner.playerIds.map((id) => byId.get(id)).filter(Boolean) as LabPlayer[] : undefined} onPick={(p) => set(give, [...get, p])} />} />
      </div>

      <div className="min-w-0">
      {!ready ? (
        <p className="py-6 text-center text-sm text-muted-foreground desk:pt-2">Add at least one player to each side to see the grade.</p>
      ) : (
        <>
          <section className={`mt-3 rounded-2xl border p-3 desk:mt-0 ${verdict === "Fair" ? "border-lab/40 bg-lab/5" : "border-border bg-surface-1"}`}>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Verdict <GradeLegend kind="trade" /></span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${verdict === "Fair" ? "bg-lab/20 text-lab" : verdict === "Slight edge" ? "bg-warning/20 text-warning" : "bg-destructive/20 text-destructive"}`}>{verdict}</span>
            </div>
            <div className="mt-1 flex items-center gap-3">
              {(() => {
                // Grade for the receiving side ("You get" / Team B's haul) from the value gap.
                const g = gap >= 0.25 ? "A+" : gap >= 0.15 ? "A" : gap >= 0.07 ? "B+" : gap > -0.07 ? "B" : gap > -0.15 ? "C" : gap > -0.25 ? "D" : "F";
                const tone = g.startsWith("A") ? "border-success/60 text-success" : g.startsWith("B") ? "border-lab/60 text-lab" : g === "C" ? "border-warning/60 text-warning" : "border-destructive/60 text-destructive";
                return <span className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border-2 ${tone}`}><span className="font-display text-2xl leading-none">{g}</span><span className="text-[8px] font-bold uppercase">{personal ? "your grade" : "Team A"}</span></span>;
              })()}
              <p className="font-display text-xl uppercase leading-tight">{headline}</p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
              {[
                { k: "Rest of season", v: sr.ros - sg.ros },
                { k: "Playoffs", v: Math.round((sr.playoffs - sg.playoffs) * 10) / 10 },
                { k: lineup ? "Lineup /wk" : "Value gap", v: lineup ? lineup.lineupDelta : Math.round((tv - gv) * 10) / 10 },
              ].map((t) => (
                <div key={t.k} className="rounded-xl bg-surface-2/70 px-1 py-1.5">
                  <p className={`font-display text-lg leading-none tabular-nums ${t.v > 0 ? "text-success" : t.v < 0 ? "text-destructive" : ""}`}>{t.v > 0 ? "+" : ""}{t.v}</p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{t.k}</p>
                </div>
              ))}
            </div>
            <p className="mt-1 text-center text-[10px] text-muted-foreground">Points for the side that {personal ? "you receive" : "Team A receives"}, vs what's sent.</p>
            <div className="relative mt-3 h-4 overflow-hidden rounded-full bg-surface-2">
              <div className="absolute inset-y-0 left-0 bg-lab/80" style={{ width: `${100 - getShare}%` }} />
              <div className="absolute inset-y-0 right-0 bg-success/60" style={{ width: `${getShare}%` }} />
              <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-foreground/70" />
            </div>
            <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>{labelGive}: {gv}</span><span>{labelGet.split(" · ")[0]}: {tv}</span></div>
            <h3 className="mt-3 text-xs font-bold">Why this grade</h3>
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              <li>Adjusted package value: {gv} vs {tv} — {absGap.toFixed(1)} point gap. Extra pieces are discounted.</li>
              <li>Receiving side projects {sr.ros - sg.ros >= 0 ? "+" : ""}{sr.ros - sg.ros} ROS points and {(sr.playoffs - sg.playoffs).toFixed(1)} playoff points versus the sending side (raw totals).</li>
              {[...sg.risks, ...sr.risks].slice(0, 3).map((r) => <li key={r}>{r}</li>)}
              {give.length !== get.length && <li>The larger package needs {Math.abs(give.length - get.length)} extra roster spot(s).</li>}
              {lineup && <li>{lineup.headline}</li>}
            </ul>
          </section>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <Compare label="Rest of season pts" a={sg.ros} b={sr.ros} />
            <Compare label={`Playoff pts (${playoffLabel(pool.playoffWeeks, true)})`} a={sg.playoffs} b={sr.playoffs} />
          </div>

          {lineup && (
            <Card title="Your lineup" className="mt-2">
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat label="Per week" before={lineup.lineupBefore} after={lineup.lineupAfter} />
                <Stat label="Rest of season" before={lineup.rosBefore} after={lineup.rosAfter} />
                <Stat label="Playoffs" before={lineup.playoffBefore} after={lineup.playoffAfter} />
              </div>
              <ul className="mt-2 space-y-0.5 text-[12px]">{lineup.reasons.map((r) => <li key={r}>• {r}</li>)}</ul>
            </Card>
          )}

          <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex w-full items-center justify-between rounded-xl border border-border bg-surface-1 px-3 py-2 text-[12px] font-semibold">
            <span>Details and risks</span><ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <Card className="mt-2" right={<Why>Value is points above a replacement player for the rest of the season, from the same in-depth model as Rankings. In one-QB leagues quarterback value is discounted. Extra pieces in a package count less, so two average players don't beat one star.</Why>} title="Breakdown">
              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <div><p className="mb-1 font-semibold">{labelGive}</p>{sg.risks.length ? sg.risks.map((r) => <p key={r} className="text-warning">• {r}</p>) : <p className="text-muted-foreground">No flags.</p>}</div>
                <div><p className="mb-1 font-semibold">{labelGet.split(" · ")[0]}</p>{sr.risks.length ? sr.risks.map((r) => <p key={r} className="text-warning">• {r}</p>) : <p className="text-muted-foreground">No flags.</p>}</div>
              </div>
              {give.length !== get.length && <p className="mt-2 text-[12px] text-muted-foreground">The side getting more players needs {Math.abs(give.length - get.length)} open roster spot{Math.abs(give.length - get.length) > 1 ? "s" : ""}.</p>}
            </Card>
          )}

          {fairPicks.length > 0 && (
            <Card title="Even it out" className="mt-2">
              <p className="mb-1 text-[12px] text-muted-foreground">{favors === "get" ? `${labelGive.replace(" sends", "")} could add:` : `Ask for one of these from ${(labelGet.split(" · ")[0] ?? labelGet).replace(" sends", "")}:`}</p>
              <div className="divide-y divide-border">
                {fairPicks.map((p) => (
                  <PlayerLine key={p.id} p={p} right={<span className="flex items-center gap-2"><GradeChip score={p.value} /><button type="button" onClick={() => (favors === "get" ? set([...give, p], get) : set(give, [...get, p]))} className="h-8 rounded-lg bg-lab px-3 text-xs font-semibold text-lab-foreground">Add</button></span>} />
                ))}
              </div>
            </Card>
          )}

          <div className="mt-2 flex flex-wrap gap-2">
            {(() => {
              // Public link opens the same players in the guest Lab (public preset numbers, no league data).
              const u = new URL("/explore", "https://bbsports.app");
              u.searchParams.set("mode", "trade"); u.searchParams.set("a", give.slice(0, 4).map((p) => p.id).join(",")); u.searchParams.set("b", get.slice(0, 4).map((p) => p.id).join(","));
              const card = { kicker: `Trade check · ${verdict}`, title: headline, lines: [...give.map((p) => ({ left: `${labelGive}: ${p.name}`, right: String(p.value) })), ...get.map((p) => ({ left: `${labelGet.split(" · ")[0]}: ${p.name}`, right: String(p.value) }))], link: u.toString() };
              void card; void shareLabCard;
              const cardPlayer = (p: LabPlayer, grades: boolean, photos: boolean): TradeCardPlayer => ({ name: p.name, meta: `${p.pos} · ${p.team}`, photos: photos ? playerPhotoSources(p) : [], grade: grades ? p.value : null, note: availability(p.injury) !== "healthy" && p.injury ? p.injury : undefined });
              const fmt = (n: number) => String(Math.round(n * 10) / 10);
              const build = (on: Partial<Record<"photos" | "grades" | "split" | "stats" | "lineup" | "notes", boolean>>, format: "post" | "story") => ({
                kicker: `Trade check${pool.week ? ` · Week ${pool.week}` : ""}`,
                verdict, headline, format,
                sides: [
                  { label: labelGive, sub: personal ? "You give" : "Team A", players: give.map((p) => cardPlayer(p, !!on.grades, !!on.photos)), pct: on.split ? 100 - getShare : null, winner: favors === "give" },
                  { label: labelGet.split(" · ")[0]!, sub: personal ? (partner?.name ?? "You get") : "Team B", players: get.map((p) => cardPlayer(p, !!on.grades, !!on.photos)), pct: on.split ? getShare : null, winner: favors === "get" },
                ] as [import("@/lib/trade-card").TradeCardSide, import("@/lib/trade-card").TradeCardSide],
                showBar: !!on.split,
                stats: on.stats ? [
                  { label: "Rest of season pts", a: fmt(sg.ros), b: fmt(sr.ros), better: sg.ros === sr.ros ? null : sg.ros > sr.ros ? "a" as const : "b" as const },
                  { label: `Playoff pts (${playoffLabel(pool.playoffWeeks, true)})`, a: fmt(sg.playoffs), b: fmt(sr.playoffs), better: sg.playoffs === sr.playoffs ? null : sg.playoffs > sr.playoffs ? "a" as const : "b" as const },
                  ...(lineup && on.lineup ? [{ label: "My lineup / wk", a: fmt(lineup.lineupBefore), b: fmt(lineup.lineupAfter), better: lineup.lineupDelta > 0 ? "b" as const : lineup.lineupDelta < 0 ? "a" as const : null }] : []),
                ] : [],
                notes: on.notes ? [...sg.risks, ...sr.risks].slice(0, 3) : [],
                footer: "bbsports.app/lab",
              });
              return <>
                <ShareButton label="Save image" onShare={() => setImageOpen(true)} />
                <TradeImageDialog open={imageOpen} onOpenChange={setImageOpen} build={build} sharePath="/lab/trade" options={[
                  { key: "photos", label: "Player photos", on: true },
                  { key: "grades", label: "Value grades", on: true },
                  { key: "split", label: "Value split bar", on: true },
                  { key: "stats", label: "Points comparison", on: true },
                  ...(lineup ? [{ key: "lineup", label: "My lineup change", on: true }] : []),
                  { key: "notes", label: "Risk notes", on: true },
                ]} />
                <ShareButton label="Public link" onShare={() => void navigator.clipboard.writeText(u.toString()).then(() => toast.success("Link copied — anyone can open it")).catch(() => toast.error("Couldn't copy the link"))} />
              </>;
            })()}
            {personal && partner && <ActInLeague league={league} action={{ kind: "trade", teamId: partner.id, send: give.map((p) => p.id), receive: get.map((p) => p.id) }} />}
            <button type="button" onClick={() => void save()} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Bookmark className="h-3.5 w-3.5" /> Save</button>
            <button type="button" onClick={() => void poll({ data: { kind: "trade", question: `Would you do ${give.map((p) => p.name).join(" + ")} for ${get.map((p) => p.name).join(" + ")}?`, options: ["Accept", "Decline"] } }).then((r) => (r.friends === 0 ? toast.message("Poll saved, but none of your friends follow you back yet — only mutual follows get it.") : toast.success(r.friends ? `Sent to ${r.friends} friend${r.friends === 1 ? "" : "s"}` : "Poll saved"))).catch((e: Error) => toast.error(e.message))} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-semibold"><Users className="h-3.5 w-3.5" /> Ask friends</button>
            {(give.length || get.length) > 0 && <button type="button" onClick={() => set([], [])} className="inline-flex h-9 items-center px-3 text-xs font-semibold text-muted-foreground">Clear</button>}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

function Side({ title, list, roles, total, winning, onRemove, picker }: { title: string; list: LabPlayer[]; roles: Map<string, RoleInfo>; total: number; winning: boolean; onRemove: (p: LabPlayer) => void; picker: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-2xl border p-2 ${winning ? "border-success/50 bg-success/5" : "border-border bg-surface-1"}`}>
      <div className="mb-1 flex items-center justify-between gap-1 px-0.5">
        <h2 className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{title}</h2>
        <span className="font-display text-sm tabular-nums">{total}</span>
      </div>
      <div className="space-y-1.5">
        {list.map((p) => {
          const r = roles.get(p.id);
          return (
            <div key={p.id} className="relative rounded-xl bg-surface-2 p-1.5">
              <button type="button" onClick={() => onRemove(p)} aria-label={`Remove ${p.name}`} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
              <div className="flex items-center gap-1.5 pr-4">
                {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full bg-background object-cover" /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-background text-[9px] font-bold">{p.pos}</span>}
                <span className="min-w-0"><span className="block truncate text-[12px] font-semibold">{p.name}</span><span className="block truncate text-[10px] text-muted-foreground">{p.pos} · {p.team} · {p.perWeek}/wk</span></span>
              </div>
              <div className="mt-1 flex items-center justify-between"><GradeChip score={p.value} /><InjuryTag injury={p.injury} /></div>
              {r?.fillIn && <p className="mt-1 text-[9px] font-semibold leading-tight text-warning">Fill-in role</p>}
            </div>
          );
        })}
        {picker}
      </div>
    </section>
  );
}

function Compare({ label, a, b }: { label: string; a: number; b: number }) {
  const d = Math.round((b - a) * 10) / 10;
  return (
    <div className="rounded-xl bg-surface-1 p-2 text-center ring-1 ring-border">
      <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="font-display text-base tabular-nums">{a} <span className="text-muted-foreground">vs</span> {b}</p>
      <MirrorBar a={a} b={b} />
      <p className={`text-[10px] font-semibold ${Math.abs(d) < 1 ? "text-muted-foreground" : "text-foreground"}`}>{Math.abs(d) < 1 ? "even" : `${d > 0 ? "+" : ""}${d} to the right side`}</p>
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
  if (!league || league.provider === "manual" || !roster.length) return <Verdict tone="ok" title="Connect a league to find trades">The finder checks every other team's roster, so it needs a BB, Sleeper, ESPN or MyFantasyLeague league.</Verdict>;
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
          <div key={k} className="rounded-2xl border border-border bg-surface-1 p-3">
            <button type="button" onClick={() => void navigate({ to: "/lab/trade", search: { give: i.give.map((p) => p.id).join(","), get: i.get.map((p) => p.id).join(",") } })} className="w-full text-left">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground"><span>With {i.teamName}</span><span className="font-bold text-success">+{i.myGain} pts/wk for you</span></div>
              <p className="mt-1 text-sm"><span className="text-muted-foreground">Give</span> <b>{i.give.map((p) => p.name).join(" + ")}</b></p>
              <p className="text-sm"><span className="text-muted-foreground">Get</span> <b>{i.get.map((p) => p.name).join(" + ")}</b></p>
              <p className="mt-1 text-[11px] text-muted-foreground">Their lineup: {i.theirGain >= 0 ? "+" : ""}{i.theirGain} pts/wk · tap to grade it</p>
            </button>
            <ActInLeague league={league} action={{ kind: "trade", teamId: i.teamId, send: i.give.map((p) => p.id), receive: i.get.map((p) => p.id) }} className="mt-2 inline-flex h-8 items-center gap-1 rounded-lg bg-lab px-3 text-[11px] font-semibold text-lab-foreground" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Saved() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["lab", "saved"], queryFn: async () => (await supabase.from("lab_saved_trades").select("*").order("created_at", { ascending: false }).limit(50)).data ?? [] });
  if (q.isLoading) return <Loading standalone />;
  if (q.error) return <Loading error="Couldn't load your saved trades." onRetry={() => void q.refetch()} />;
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
