/**
 * Dynasty > Cap: contracts and the hard salary cap (contracts.server capSheet). Shows your cap bar
 * (salaries, dead money, room), every contract with its kind and years, the offseason decision
 * for each expiring player (re-sign for 1-N years at today's price, franchise tag, or let go),
 * the whole league's cap table (tap a team to see its books), and commissioner fixes.
 */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Pencil } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { TeamLogo } from "@/components/league/identity";
import { askConfirm } from "@/components/confirm-host";
import { capSheetQuery } from "@/lib/dynasty-queries";
import { decideContract, savePlayerContract } from "@/lib/dynasty.functions";
import { yearsLabel } from "@/lib/contracts";

const money = (n: number) => `$${Math.round(n)}`;

export function CapPanel({ leagueId, isCommish }: { leagueId: string | null; isCommish: boolean }) {
  const [teamId, setTeamId] = useState<string | null>(null);
  const q = useQuery(capSheetQuery(leagueId, teamId));
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [years, setYears] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [edit, setEdit] = useState({ salary: 0, years: 0 });
  const [rules, setRules] = useState(false);
  const d = q.data;

  if (q.isLoading) return <div className="panel h-72 animate-pulse" aria-hidden />;
  if (!d || !d.enabled) return <p className="panel p-5 text-center text-sm text-muted-foreground">Contracts are switched off in this league. A commissioner can turn them on in League settings, under Dynasty & taxi.</p>;
  const r = d.rules;
  const t = d.team;
  const mine = Boolean(t && t.teamId === d.myTeamId);
  const done = () => void qc.invalidateQueries({ queryKey: ["engine"] });

  const act = async (playerId: string, name: string, action: "resign" | "tag" | "walk", price?: number) => {
    if (!t) return;
    const y = years[playerId] ?? 1;
    const ok = await askConfirm({
      title: action === "walk" ? `Let ${name} go?` : action === "tag" ? `Tag ${name}?` : `Re-sign ${name}?`,
      destructive: action === "walk",
      description: action === "walk" ? "He's dropped to the player pool. There's no dead money on an expired deal." : action === "tag" ? `${money(price ?? 0)} for 1 season. You get one tag a year.` : `${money(price ?? 0)} a season for ${y} season${y === 1 ? "" : "s"}.`,
      confirmLabel: action === "walk" ? "Let him go" : action === "tag" ? "Use the tag" : "Re-sign",
    });
    if (!ok) return;
    setBusy(playerId);
    decideContract({ data: { leagueId: leagueId!, teamId: t.teamId, playerId, action, years: y } })
      .then(() => { toast.success(action === "walk" ? `${name} is gone` : action === "tag" ? `${name} tagged` : `${name} re-signed`); done(); })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setBusy(null));
  };

  const usedPct = t ? Math.min(100, (t.salaries / Math.max(1, r.cap)) * 100) : 0;
  const deadPct = t ? Math.min(100 - usedPct, (t.dead / Math.max(1, r.cap)) * 100) : 0;
  const expiring = t?.rows.filter((x) => x.status === "expiring") ?? [];
  const signed = t?.rows.filter((x) => x.status !== "expiring") ?? [];

  return (
    <div className="space-y-3">
      {t && (
        <section className="panel overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border bg-primary/5 px-3 py-2.5">
            <p className="min-w-0 flex-1 truncate font-display text-base uppercase leading-none">{mine ? "Your cap" : t.name}</p>
            {!mine && d.myTeamId && <button type="button" onClick={() => setTeamId(null)} className="text-[11px] font-semibold text-primary">Back to mine</button>}
          </div>
          <div className="p-3">
            <div className="flex items-end justify-between gap-2">
              <div>
                <p className={`num font-display text-4xl leading-none ${t.room < 0 ? "text-destructive" : "text-primary"}`}>{t.room < 0 ? `-${money(-t.room)}` : money(t.room)}</p>
                <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t.room < 0 ? "Over the cap" : "Cap room"}</p>
              </div>
              <p className="text-right text-[12px] text-muted-foreground">{money(t.used)} of {money(r.cap)} used</p>
            </div>
            <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <span className="h-full bg-primary" style={{ width: `${usedPct}%` }} />
              <span className="h-full bg-destructive/70" style={{ width: `${deadPct}%` }} />
            </div>
            <div className="mt-1.5 flex gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />Salaries {money(t.salaries)}</span>
              {t.dead > 0 && <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-destructive/70" />Dead money {money(t.dead)}</span>}
            </div>
            {t.room < 0 && mine && <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-[11px] text-destructive">You're over the cap. You can't add players or take on salary in a trade until you cut or trade your way under.</p>}
            {t.deadLines.length > 0 && <p className="mt-2 text-[11px] text-muted-foreground">Dead money this season: {t.deadLines.map((l) => `${l.name} ${money(l.amount)}`).join(" · ")}</p>}
          </div>
        </section>
      )}

      {t && expiring.length > 0 && (
        <section className="panel overflow-hidden border-primary/40">
          <div className="border-b border-border px-3 py-2.5">
            <p className="font-display text-base uppercase leading-none">Expiring · {expiring.length}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{mine ? "Decide before the rookie draft starts. Anyone left undecided walks." : "These deals ran out. The team decides before the rookie draft."}</p>
          </div>
          <ul>
            {expiring.map((x) => (
              <li key={x.playerId} className="border-b border-border/60 px-3 py-3 last:border-0">
                <div className="flex items-center gap-2">
                  <span className="w-7 text-[11px] font-bold text-primary">{x.position}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{x.name}</span>
                    <span className="block text-[11px] text-muted-foreground">{x.nflTeam}{x.age ? ` · age ${x.age}` : ""} · last deal {money(x.salary)}</span>
                  </span>
                </div>
                {x.resign && (
                  <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
                    <span className="text-[12px]">
                      Re-sign at <b className="num">{money(x.resign.price)}</b>/season
                      <span className={`ml-1 text-[11px] font-semibold ${x.resign.price > x.resign.lastSalary ? "text-destructive" : x.resign.price < x.resign.lastSalary ? "text-success" : "text-muted-foreground"}`}>
                        {x.resign.price === x.resign.lastSalary ? "same as now" : `${x.resign.price > x.resign.lastSalary ? "+" : "-"}${money(Math.abs(x.resign.price - x.resign.lastSalary))}`}
                      </span>
                    </span>
                    {mine && (
                      <select aria-label="Seasons" value={years[x.playerId] ?? 1} onChange={(e) => setYears({ ...years, [x.playerId]: Number(e.target.value) })} className="h-9 rounded-lg border border-border bg-card px-2 text-xs">
                        {Array.from({ length: x.resign.maxYears }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} season{n === 1 ? "" : "s"}</option>)}
                      </select>
                    )}
                  </div>
                )}
                {mine && d.offseason && (
                  <div className={`mt-2 grid gap-1.5 ${x.tag && !t.tagUsed ? "grid-cols-3" : "grid-cols-2"}`}>
                    <Button size="sm" className="h-9 text-xs" disabled={busy === x.playerId} onClick={() => void act(x.playerId, x.name, "resign", x.resign?.price)}>Re-sign</Button>
                    {x.tag && !t.tagUsed && <Button size="sm" variant="outline" className="h-9 text-xs" disabled={busy === x.playerId} onClick={() => void act(x.playerId, x.name, "tag", x.tag?.price)}>Tag {money(x.tag.price)}</Button>}
                    <Button size="sm" variant="outline" className="h-9 text-xs" disabled={busy === x.playerId} onClick={() => void act(x.playerId, x.name, "walk")}>Let go</Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {t && (
        <section className="panel overflow-hidden">
          <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_4rem] gap-2 border-b border-border bg-surface-2/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            <span>Contracts · {signed.length}</span><span className="text-right">Salary</span><span className="text-right">Years</span>
          </div>
          <ul>
            {signed.map((x) => (
              <li key={x.playerId} className="border-b border-border/50 px-3 py-2 last:border-0">
                <div className="grid grid-cols-[minmax(0,1fr)_3.5rem_4rem] items-center gap-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold"><span className="mr-1.5 text-[11px] font-bold text-primary">{x.position}</span>{x.name}</span>
                    <span className="block text-[10px] text-muted-foreground">{x.kindLabel}{x.nflTeam ? ` · ${x.nflTeam}` : ""}</span>
                  </span>
                  <span className="num text-right text-[13px] font-bold">{money(x.salary)}</span>
                  <span className="flex items-center justify-end gap-1 text-right text-[12px] text-muted-foreground">
                    {yearsLabel(x.years, x.status)}
                    {isCommish && <button type="button" aria-label={`Edit ${x.name}'s contract`} onClick={() => { setEditing(editing === x.playerId ? null : x.playerId); setEdit({ salary: x.salary, years: x.years }); }} className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground active:bg-surface-2"><Pencil className="h-3.5 w-3.5" /></button>}
                  </span>
                </div>
                {editing === x.playerId && (
                  <div className="mt-2 flex items-center gap-2 rounded-lg bg-surface-2 p-2 text-[11px]">
                    <label className="flex items-center gap-1">$<input type="number" min={0} value={edit.salary} onChange={(e) => setEdit({ ...edit, salary: Number(e.target.value) || 0 })} className="h-8 w-16 rounded-md border border-border bg-card px-1.5 text-right" /></label>
                    <label className="flex items-center gap-1"><input type="number" min={0} max={r.maxYears} value={edit.years} onChange={(e) => setEdit({ ...edit, years: Number(e.target.value) || 0 })} className="h-8 w-12 rounded-md border border-border bg-card px-1.5 text-right" />yrs</label>
                    <Button size="sm" className="ml-auto h-8 text-xs" onClick={() => savePlayerContract({ data: { leagueId: leagueId!, playerId: x.playerId, salary: edit.salary, years: edit.years } }).then(() => { toast.success("Contract updated"); setEditing(null); done(); }).catch((e: Error) => toast.error(e.message))}>Save</Button>
                  </div>
                )}
              </li>
            ))}
            {signed.length === 0 && <li className="px-3 py-4 text-center text-xs text-muted-foreground">No contracts yet.</li>}
          </ul>
        </section>
      )}

      <section className="panel overflow-hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_3.6rem_3.6rem] gap-2 border-b border-border bg-surface-2/50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          <span>League cap · {money(r.cap)}</span><span className="text-right">Used</span><span className="text-right">Room</span>
        </div>
        <ul>
          {d.table.map((row) => (
            <li key={row.teamId}>
              <button type="button" onClick={() => setTeamId(row.teamId)} className={`grid min-h-12 w-full grid-cols-[minmax(0,1fr)_3.6rem_3.6rem] items-center gap-2 border-b border-border/50 px-3 py-2 text-left active:bg-surface-2 ${row.teamId === t?.teamId ? "bg-primary/10" : ""}`}>
                <span className="flex min-w-0 items-center gap-2">
                  <TeamLogo name={row.name} path={row.logo} size={24} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold">{row.name}</span>
                    <span className="block text-[10px] text-muted-foreground">{row.players} contracts{row.expiring ? ` · ${row.expiring} expiring` : ""}{row.dead ? ` · ${money(row.dead)} dead` : ""}</span>
                  </span>
                </span>
                <span className="num text-right text-[12px] text-muted-foreground">{money(row.used)}</span>
                <span className={`num text-right text-[13px] font-bold ${row.room < 0 ? "text-destructive" : ""}`}>{row.room < 0 ? `-${money(-row.room)}` : money(row.room)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <button type="button" onClick={() => setRules(!rules)} aria-expanded={rules} className="flex w-full items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-left text-xs font-semibold">
        How contracts work <ChevronDown className={`h-4 w-4 transition-transform ${rules ? "rotate-180" : ""}`} />
      </button>
      {rules && (
        <div className="space-y-1.5 px-1 text-[11px] leading-snug text-muted-foreground">
          <p><span className="font-semibold text-foreground">Hard cap of {money(r.cap)}.</span> Any add, claim, trade, re-sign or tag that would leave a team over it is refused. A team that's over can still cut or trade salary away.</p>
          <p><span className="font-semibold text-foreground">Where salaries come from.</span> Players already on rosters when contracts started were priced from their dynasty value, with longer deals for younger players. Rookies get a rookie deal by draft slot ({r.rookieYears} seasons; the 1.01 costs {money(Math.round(r.cap * 0.05))}, sliding to {money(r.minSalary)} after round 2). A waiver pickup costs his winning bid for 1 season; a free agent costs {money(r.minSalary)} for 1 season. Traded players keep their contracts.</p>
          <p><span className="font-semibold text-foreground">Cutting a player</span> with seasons left leaves {r.deadCapPct}% of what's left as dead money on this season's cap.</p>
          <p><span className="font-semibold text-foreground">When a deal runs out,</span> re-sign him for 1 to {r.maxYears} seasons at what he's worth now{r.resignPremiumPct ? ` plus ${r.resignPremiumPct}%` : ""} (a player who slipped or got older costs less){r.franchiseTag ? ", use your one franchise tag a year (1 season at the average of the top 5 prices at his position)" : ""}, or let him go. Undecided players walk when the rookie draft starts.</p>
        </div>
      )}
    </div>
  );
}
