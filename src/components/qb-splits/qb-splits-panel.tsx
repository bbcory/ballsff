/**
 * QB splits panel, shared by the player card and the Lab tool: how a player
 * produced with each quarterback, the team's QBs now, a labeled outlook for a
 * QB he hasn't played with, and that QB's record as a starter.
 */
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Plus, Search } from "lucide-react";

import { BigStat, Card, Chip, Empty, Loading, Note, WeekBars } from "@/components/lab/lab-ui";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { getQbSplits, listQbOptions } from "@/lib/qb-splits.functions";
import type { QbChoice, QbSplitsView } from "@/lib/qb-splits.server";
import type { QbProfile, QbSplit, SplitGame, SplitSummary } from "@/lib/qb-splits";
import type { LabScoring } from "@/lib/lab";

const f1 = (x: number) => x.toFixed(1);
const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);
const signed = (x: number) => `${x > 0 ? "+" : ""}${x.toFixed(1)}`;
const last = (name: string) => name.split(" ").filter((p) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(p)).slice(-1)[0] ?? name;
const sampleText = { tiny: "Tiny sample", small: "Small sample", solid: "Solid sample" } as const;

export function QbSplitsPanel({ playerId, leagueId, scoring, inLab = false }: { playerId: string; leagueId?: string | null | undefined; scoring?: Pick<LabScoring, "rec" | "tePrem" | "passTd"> | null | undefined; inLab?: boolean }) {
  const fn = useServerFn(getQbSplits);
  const [customQb, setCustomQb] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const sc = scoring ? { rec: scoring.rec, tePrem: scoring.tePrem, passTd: scoring.passTd } : null;
  const q = useQuery({
    queryKey: ["qb-splits", playerId, leagueId ?? null, sc, customQb],
    queryFn: () => fn({ data: { playerId, qbPlayerId: customQb, leagueId: leagueId ?? null, scoring: sc } }),
    staleTime: 30 * 60_000,
    placeholderData: (prev) => (prev && prev.player.id === playerId ? prev : undefined),
  });
  const v = q.data;
  if (q.isLoading && !v) return <Loading label="Lining up every QB…" />;
  if (q.error) return <Empty>QB splits couldn't load. Pull to refresh or try again in a minute.</Empty>;
  if (!v) return <Empty>No NFL record for this player.</Empty>;
  if (!v.ready) return <Empty>QB splits are importing for the first time. Check back in a few hours.</Empty>;
  if (!v.splits?.overall) return <Empty>No NFL games on record for {v.player.name} from {v.seasonFrom} to {v.seasonTo}.</Empty>;
  if (v.player.pos === "QB") return <QbSelf view={v} />;
  const focusId = picked && v.choices.some((c) => c.qb.id === picked) ? picked : v.focus;
  const focus = v.choices.find((c) => c.qb.id === focusId) ?? null;
  return (
    <div className="space-y-3">
      <QbChips view={v} focus={focusId} onPick={(id) => setPicked(id)} onCustom={(id) => { setCustomQb(id); setPicked(null); }} loading={q.isFetching} />
      {focus ? <FocusView view={v} c={focus} /> : <Empty>Pick a quarterback.</Empty>}
      <AllQbs view={v} focus={focusId} onPick={(id) => setPicked(id)} />
      <Footer view={v} />
      {!inLab && (
        <Link to="/lab/qb-splits" search={{ player: v.player.id }} className="block text-center text-[12px] font-semibold text-lab">Open QB splits in the Lab</Link>
      )}
    </div>
  );
}

/* ------------------------------- QB picker ------------------------------- */

function QbChips({ view, focus, onPick, onCustom, loading }: { view: QbSplitsView; focus: string | null; onPick: (id: string) => void; onCustom: (playerId: string) => void; loading: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Who's throwing to {last(view.player.name)}?</p>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {view.choices.map((c) => (
          <Chip key={c.qb.id} active={c.qb.id === focus} onClick={() => onPick(c.qb.id)}>
            {last(c.qb.name)}
            <span className="ml-1 opacity-70">{c.qb.id === view.usual?.id ? "· usual" : c.onTeam ? `· ${view.player.team}` : c.split ? `· ${c.split.games}g` : ""}</span>
          </Chip>
        ))}
        <button type="button" onClick={() => setOpen(true)} className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-dashed border-border px-3 text-[11px] font-semibold text-muted-foreground">
          <Plus className="h-3.5 w-3.5" /> Any QB
        </button>
      </div>
      {loading && <p className="mt-1 text-[10px] text-muted-foreground">Updating…</p>}
      <QbSearch open={open} onOpenChange={setOpen} onPick={(id) => { onCustom(id); setOpen(false); }} />
    </div>
  );
}

function QbSearch({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (v: boolean) => void; onPick: (playerId: string) => void }) {
  const fn = useServerFn(listQbOptions);
  const [text, setText] = useState("");
  const list = useQuery({ queryKey: ["qb-options"], queryFn: () => fn(), enabled: open, staleTime: 60 * 60_000 });
  const hits = useMemo(() => {
    const t = text.toLowerCase().trim();
    return (list.data ?? []).filter((o) => !t || o.name.toLowerCase().includes(t) || o.team.toLowerCase() === t).slice(0, 60);
  }, [list.data, text]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="flex h-[80dvh] flex-col rounded-t-2xl bg-background pb-[max(1rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="uppercase">Pick any quarterback</SheetTitle></SheetHeader>
        <div className="relative mt-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Search a QB or a team (e.g. BAL)" className="h-11 pl-9" />
        </div>
        <div className="mt-2 min-h-0 flex-1 divide-y divide-border overflow-y-auto">
          {list.isLoading && <Loading label="Loading quarterbacks…" />}
          {hits.map((o) => (
            <button key={o.id} type="button" onClick={() => onPick(o.id)} className="flex w-full items-center gap-2 py-2 text-left">
              {o.headshot ? <img decoding="async" src={o.headshot} alt="" loading="lazy" className="h-8 w-8 rounded-full bg-surface-2 object-cover" /> : <span className="h-8 w-8 rounded-full bg-surface-2" />}
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{o.name}</span>
              <span className="text-[11px] text-muted-foreground">{o.team || "FA"}</span>
            </button>
          ))}
          {!list.isLoading && hits.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No quarterbacks match.</p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/* ------------------------------ Focused QB ------------------------------ */

function FocusView({ view, c }: { view: QbSplitsView; c: QbChoice }) {
  const usualSplit = view.splits?.splits.find((s) => s.qb.id === view.usual?.id) ?? null;
  const isUsual = c.qb.id === view.usual?.id;
  const name = view.player.name;
  const status = c.onTeam ? `On ${view.player.team} now${c.startsNow ? ` · ${c.startsNow} start${c.startsNow === 1 ? "" : "s"} this season` : ""}` : c.teamNow ? `Now on ${c.teamNow}` : "";
  return (
    <>
      <div className="flex items-center gap-2">
        {c.headshot ? <img loading="lazy" decoding="async" src={c.headshot} alt="" className="h-11 w-11 rounded-full bg-surface-2 object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-2 text-[10px] font-bold">QB</span>}
        <div className="min-w-0">
          <p className="truncate font-display text-lg uppercase leading-tight">{name} with {c.qb.name}</p>
          <p className="truncate text-[11px] text-muted-foreground">{[status, c.injury ? `Listed ${c.injury}` : ""].filter(Boolean).join(" · ") || "Quarterback"}</p>
        </div>
      </div>
      {c.split ? (
        <TogetherCard split={c.split} usual={isUsual ? null : usualSplit} pos={view.player.pos} />
      ) : (
        <Note tone="info">{last(name)} has never played a full game with {c.qb.name} from {view.seasonFrom} to {view.seasonTo}{c.profile ? ", so below is an outlook built from both QBs' records." : "."}</Note>
      )}
      {c.outlook && <OutlookCard c={c} playerName={name} together={c.split?.games ?? 0} />}
      {!c.outlook && !isUsual && !c.split?.games && c.profile && c.profile.games < 2 && <Note>Only {c.profile.games} start on record for {c.qb.name}: too few for an outlook.</Note>}
      {!c.profile && !isUsual && <Note>{c.qb.name} has no NFL starts on record from {view.seasonFrom} to {view.seasonTo}, so there's nothing to compare yet.</Note>}
      {c.profile && <ProfileCard p={c.profile} title={`${c.qb.name} as a starter`} highlight={view.player.pos} />}
    </>
  );
}

function TogetherCard({ split, usual, pos }: { split: QbSplit; usual: QbSplit | null; pos: string }) {
  const s = split.sum;
  const [open, setOpen] = useState(false);
  const delta = usual ? s.pts - usual.sum.pts : null;
  const rb = pos === "RB";
  const chrono = [...split.log].reverse().slice(-17);
  return (
    <Card title={`Together · ${split.games} game${split.games === 1 ? "" : "s"}`} right={<SampleTag sample={split.sample} />}>
      <div className="grid grid-cols-3 gap-1.5">
        <BigStat label="Pts / game" value={f1(s.pts)} tone="accent" />
        <BigStat label={usual ? `vs ${last(usual.qb.name)}` : "Seasons"} value={delta === null ? split.seasons.join(", ") : signed(delta)} tone={delta === null ? undefined : delta >= 1 ? "good" : delta <= -1 ? "bad" : undefined} />
        <BigStat label="Targets / g" value={f1(s.tgt)} />
        <BigStat label="Catches / g" value={f1(s.rec)} />
        <BigStat label={rb ? "Rush yds / g" : "Rec yds / g"} value={f1(rb ? s.rushYd : s.recYd)} />
        <BigStat label="TDs / g" value={(s.recTd + s.rushTd).toFixed(2)} />
      </div>
      <StatRow items={[
        ["Target share", pct(s.tgtShare)],
        ["Catch rate", pct(s.catchRate)],
        ["Yds / target", s.ydsPerTgt === null ? "—" : f1(s.ydsPerTgt)],
        ["Team att / g", f1(s.teamAtt)],
        ...(rb ? [["Rec yds / g", f1(s.recYd)] as [string, string]] : []),
        ["Boom", pct(s.boom)],
        ["Bust", pct(s.bust)],
        ["Best", f1(s.best)],
      ]} />
      {usual && <CompareRow a={s} b={usual.sum} aLabel={last(split.qb.name)} bLabel={last(usual.qb.name)} />}
      {chrono.length >= 2 && <WeekBars weeks={chrono.map((g, i) => ({ w: i + 1, pts: g.pts, kind: (g.pts >= s.pts * 1.5 ? "boom" : g.pts <= s.pts * 0.5 ? "bust" : "ok") as "boom" | "bust" | "ok" }))} line={usual?.sum.pts ?? s.pts} />}
      {chrono.length >= 2 && <p className="mt-0.5 text-[10px] text-muted-foreground">Oldest to newest{usual ? ` · dashed line = his average with ${last(usual.qb.name)}` : ""}</p>}
      <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex w-full items-center justify-between rounded-lg bg-surface-2 px-2.5 py-2 text-[12px] font-semibold">
        Game log <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <GameLog games={split.log} pos={pos} />}
    </Card>
  );
}

function CompareRow({ a, b, aLabel, bLabel }: { a: SplitSummary; b: SplitSummary; aLabel: string; bLabel: string }) {
  const rows: [string, number, number, (x: number) => string][] = [
    ["Points", a.pts, b.pts, f1],
    ["Targets", a.tgt, b.tgt, f1],
    ["Yards", a.recYd + a.rushYd, b.recYd + b.rushYd, f1],
    ["Team pass att", a.teamAtt, b.teamAtt, f1],
  ];
  return (
    <div className="mt-2 overflow-hidden rounded-lg border border-border text-[12px]">
      <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 bg-surface-2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        <span>Per game</span><span className="w-14 text-right">{aLabel}</span><span className="w-14 text-right">{bLabel}</span>
      </div>
      {rows.map(([label, x, y, fmt]) => (
        <div key={label} className="grid grid-cols-[1fr_auto_auto] gap-x-3 border-t border-border px-2.5 py-1 tabular-nums">
          <span className="text-muted-foreground">{label}</span>
          <span className={`w-14 text-right font-semibold ${x > y * 1.05 ? "text-success" : x < y * 0.95 ? "text-destructive" : ""}`}>{fmt(x)}</span>
          <span className="w-14 text-right">{fmt(y)}</span>
        </div>
      ))}
    </div>
  );
}

function OutlookCard({ c, playerName, together }: { c: QbChoice; playerName: string; together: number }) {
  const o = c.outlook!;
  return (
    <Card title={`Outlook if ${last(o.qb.name)} starts`} right={<SampleTag sample={o.sample} label={`${o.games} QB starts`} />}>
      <div className="grid grid-cols-3 gap-1.5">
        <BigStat label="Est. pts / game" value={f1(o.pts)} tone="accent" />
        <BigStat label={`With ${last(o.usualQb.name)}`} value={f1(o.usualPts)} />
        <BigStat label="Change" value={signed(o.delta)} tone={o.delta >= 1 ? "good" : o.delta <= -1 ? "bad" : undefined} />
      </div>
      <p className="mt-2 text-[12px] text-muted-foreground">
        About {f1(o.line.tgt)} targets, {f1(o.line.rec)} catches, {Math.round(o.line.recYd)} receiving yards{o.line.car >= 3 ? ` and ${f1(o.line.car)} carries for ${Math.round(o.line.rushYd)} yards` : ""} a game.
      </p>
      <div className="mt-2 overflow-hidden rounded-lg border border-border text-[12px]">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 bg-surface-2 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
          <span>His offenses</span><span className="w-12 text-right">{last(o.usualQb.name)}</span><span className="w-12 text-right">{last(o.qb.name)}</span><span className="w-12 text-right">Effect</span>
        </div>
        {o.factors.map((x) => {
          const fmt = (v: number) => (x.key === "catch" ? pct(v) : x.key === "td" ? `${(v * 100).toFixed(1)}%` : f1(v));
          const eff = Math.round((x.applied - 1) * 100);
          return (
            <div key={x.key} className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 border-t border-border px-2.5 py-1 tabular-nums">
              <span className="min-w-0 truncate text-muted-foreground">{x.label}</span>
              <span className="w-12 text-right">{fmt(x.usual)}</span>
              <span className="w-12 text-right">{fmt(x.next)}</span>
              <span className={`w-12 text-right font-semibold ${eff >= 3 ? "text-success" : eff <= -3 ? "text-destructive" : "text-muted-foreground"}`}>{eff > 0 ? "+" : ""}{eff}%</span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
        Estimate, not a projection: {last(playerName)}'s own per-game line with {o.usualQb.name}, adjusted by how {o.qb.name}'s offenses passed to {o.factors[1]?.label.split(" ").slice(-1)[0] ?? "his position"} compared with {last(o.usualQb.name)}'s. Smaller samples are pulled toward no change, rushing stays at his usual level, and weekly projections are not changed.
        {together > 0 ? ` They've played ${together} full game${together === 1 ? "" : "s"} together — see the real numbers above.` : ""}
      </p>
    </Card>
  );
}

function ProfileCard({ p, title, highlight }: { p: QbProfile; title: string; highlight?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card title={title} right={<SampleTag sample={p.sample} label={`${p.games} starts`} />}>
      <div className="grid grid-cols-3 gap-1.5">
        <BigStat label="Pass att / g" value={f1(p.passAtt)} />
        <BigStat label="Yds / att" value={p.ydsPerAtt === null ? "—" : f1(p.ydsPerAtt)} />
        <BigStat label="EPA / dropback" value={p.epaPerDb === null ? "—" : p.epaPerDb.toFixed(2)} tone={p.epaPerDb === null ? undefined : p.epaPerDb >= 0.1 ? "good" : p.epaPerDb <= -0.05 ? "bad" : undefined} />
      </div>
      <StatRow items={[
        ["Comp %", pct(p.cmpPct)],
        ["TD rate", p.tdRate === null ? "—" : `${(p.tdRate * 100).toFixed(1)}%`],
        ["INT rate", p.intRate === null ? "—" : `${(p.intRate * 100).toFixed(1)}%`],
        ["Sacks / g", f1(p.sacks)],
        ["Pass yds / g", f1(p.passYd)],
        ["Seasons", p.seasons.join(", ")],
      ]} />
      {p.roles.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">His top targets averaged (fantasy pts / game)</p>
          <div className="grid grid-cols-2 gap-1.5">
            {p.roles.map((r) => (
              <div key={r.role} className={`rounded-lg px-2 py-1.5 ${highlight && r.role.startsWith(highlight) ? "bg-lab/15" : "bg-surface-2"}`}>
                <span className="flex items-baseline justify-between"><span className="text-[11px] font-bold">{r.role}</span><span className="font-display text-base tabular-nums">{f1(r.pts)}</span></span>
                <span className="block truncate text-[10px] text-muted-foreground">{f1(r.tgt)} tgt/g · {r.names.slice(0, 3).map(last).join(", ")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex w-full items-center justify-between rounded-lg bg-surface-2 px-2.5 py-2 text-[12px] font-semibold">
        Team by team <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="mt-1 divide-y divide-border text-[12px]">
          {p.stints.map((s) => (
            <li key={`${s.season}-${s.team}`} className="py-1.5">
              <p className="font-semibold">{s.season} {s.team} · {s.games} start{s.games === 1 ? "" : "s"}</p>
              {s.leaders.map((l) => (
                <p key={l.id} className="flex justify-between gap-2 text-muted-foreground">
                  <span className="truncate">{l.name} <span className="text-[10px]">{l.pos}</span></span>
                  <span className="shrink-0 tabular-nums">{f1(l.tgt)} tgt · {f1(l.recYd)} yds · <span className="font-semibold text-foreground">{f1(l.pts)}</span></span>
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* --------------------------------- Lists --------------------------------- */

function AllQbs({ view, focus, onPick }: { view: QbSplitsView; focus: string | null; onPick: (id: string) => void }) {
  const splits = view.splits?.splits ?? [];
  const mixed = view.splits?.mixed ?? [];
  if (!splits.length) return null;
  return (
    <Card title="Every QB he's played with">
      <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-x-3 px-1 pb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        <span>QB</span><span className="w-6 text-right">G</span><span className="w-10 text-right">Pts</span><span className="w-9 text-right">Tgt</span><span className="w-10 text-right">Yds</span>
      </div>
      {splits.map((s) => (
        <button key={s.qb.id} type="button" onClick={() => onPick(s.qb.id)} className={`grid w-full grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-3 rounded-lg px-1 py-1.5 text-left text-[12px] tabular-nums ${s.qb.id === focus ? "bg-lab/15" : ""}`} disabled={!view.choices.some((c) => c.qb.id === s.qb.id)}>
          <span className="min-w-0 truncate font-semibold">{s.qb.name}<span className="ml-1 text-[10px] font-normal text-muted-foreground">{s.seasons.length > 2 ? `${s.seasons[s.seasons.length - 1]}–${s.seasons[0]}` : s.seasons.join(", ")}</span></span>
          <span className="w-6 text-right">{s.games}</span>
          <span className="w-10 text-right font-semibold">{f1(s.sum.pts)}</span>
          <span className="w-9 text-right">{f1(s.sum.tgt)}</span>
          <span className="w-10 text-right">{Math.round(s.sum.recYd + s.sum.rushYd)}</span>
        </button>
      ))}
      {mixed.length > 0 && <MixedNote games={mixed} />}
    </Card>
  );
}

function MixedNote({ games }: { games: SplitGame[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 text-[11px] text-muted-foreground">
      <button type="button" onClick={() => setOpen(!open)} className="font-semibold underline-offset-2 hover:underline">
        {games.length} game{games.length === 1 ? "" : "s"} split between QBs left out {open ? "▴" : "▾"}
      </button>
      {open && (
        <ul className="mt-1 space-y-0.5">
          {games.map((g) => (
            <li key={`${g.season}-${g.week}-${g.team}`} className="flex justify-between gap-2">
              <span className="truncate">{g.season} {g.post ? "Playoffs" : `Wk ${g.week}`} vs {g.opp}: {g.qbs}</span>
              <span className="shrink-0 tabular-nums">{f1(g.pts)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GameLog({ games, pos }: { games: SplitGame[]; pos: string }) {
  const n = (g: SplitGame, k: string) => g.s[k] ?? 0;
  return (
    <ul className="mt-1 divide-y divide-border text-[12px]">
      {games.map((g) => (
        <li key={`${g.season}-${g.week}-${g.team}`} className="flex items-center justify-between gap-2 py-1.5">
          <span className="w-24 shrink-0 text-muted-foreground">{g.season} {g.post ? "PO" : `W${g.week}`} {g.team === g.opp ? "" : `v ${g.opp}`}</span>
          <span className="min-w-0 flex-1 truncate tabular-nums">
            {pos === "RB" ? `${n(g, "rush_att")}-${n(g, "rush_yd")} rush · ` : ""}
            {n(g, "rec")}/{n(g, "rec_tgt")} · {n(g, "rec_yd")} yds{n(g, "rec_td") + n(g, "rush_td") ? ` · ${n(g, "rec_td") + n(g, "rush_td")} TD` : ""}
          </span>
          <span className="w-10 shrink-0 text-right font-semibold tabular-nums">{f1(g.pts)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------- QB himself ------------------------------- */

function QbSelf({ view }: { view: QbSplitsView }) {
  if (!view.self) return <Empty>No full starts on record for {view.player.name} from {view.seasonFrom} to {view.seasonTo}.</Empty>;
  return (
    <div className="space-y-3">
      <Note tone="info">QB splits show how pass catchers and backs did with each quarterback. Open one of {last(view.player.name)}'s receivers to see their numbers with him and his backups; below is his own record as a starter.</Note>
      <div className="grid grid-cols-3 gap-1.5">
        <BigStat label="Fantasy pts / start" value={f1(view.self.pts)} tone="accent" />
        <BigStat label="Pass TD / g" value={view.self.passTd.toFixed(2)} />
        <BigStat label="Rush yds / g" value={f1(view.self.rushYd)} />
      </div>
      <ProfileCard p={view.self} title={`${view.player.name} as a starter`} />
      <Footer view={view} />
    </div>
  );
}

/* --------------------------------- Bits --------------------------------- */

function StatRow({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-x-2 gap-y-1.5">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <span className="block font-display text-sm tabular-nums leading-none">{value}</span>
          <span className="block truncate text-[9px] uppercase tracking-wide text-muted-foreground">{label}</span>
        </div>
      ))}
    </div>
  );
}

function SampleTag({ sample, label }: { sample: "tiny" | "small" | "solid"; label?: string }) {
  const c = sample === "solid" ? "bg-success/15 text-success" : sample === "small" ? "bg-warning/15 text-warning" : "bg-destructive/15 text-destructive";
  return <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${c}`}>{label ? `${label} · ` : ""}{sampleText[sample]}</span>;
}

function Footer({ view }: { view: QbSplitsView }) {
  return (
    <p className="text-[10px] leading-snug text-muted-foreground">
      Regular season and playoff games, {view.seasonFrom}–{view.seasonTo}, scored with your scoring. A game counts for a QB only when he took 75%+ of the team's dropbacks. Source: nflverse game logs{view.updatedAt ? `, updated ${new Date(view.updatedAt).toLocaleDateString()}` : ""}.
    </p>
  );
}
