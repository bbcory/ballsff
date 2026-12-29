import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Plus, Send, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PlayerHead, PosChip } from "@/components/draft/shared";
import { proposeMultiTeamTrade } from "@/lib/engine.functions";
import { ledgerByTeam, MAX_TRADE_TEAMS, validateMultiTrade, type MultiItem } from "@/lib/trade-multi";
import type { TradeHubData } from "@/lib/trade-block-types";
import { tradeValueGrade } from "@/lib/trade-scale";
import { logAction } from "@/lib/activity";
import { valueGradeTone } from "./value-grade";
import { useTradeOfferDisplay } from "@/lib/trade-offer-display";

const VERDICT: Record<string, { label: string; tone: string }> = {
  win: { label: "Comes out ahead", tone: "text-success" },
  fair: { label: "Fair", tone: "text-foreground" },
  loss: { label: "Gives up more", tone: "text-destructive" },
};

/**
 * Build a 3- or 4-team deal. Tap a piece on any team, then choose where it
 * goes. Every team sees what it sends and gets, and must accept.
 */
export function MultiTeamBuilder({ leagueId, hub, onSent }: { leagueId: string; hub: TradeHubData; onSent?: () => void }) {
  // Same switch as the two-team builder (Admin → App features → Trade offers).
  const showGrade = useTradeOfferDisplay().builderGrade;
  const qc = useQueryClient();
  const propose = useServerFn(proposeMultiTeamTrade);
  const me = hub.myTeamId!;
  const others = hub.teams.filter((t) => t.id !== me);
  const [teamIds, setTeamIds] = useState<string[]>([me, ...others.slice(0, 2).map((t) => t.id)]);
  const [items, setItems] = useState<MultiItem[]>([]);
  const [picking, setPicking] = useState<string>(teamIds[0]!);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useAskBeforeLeaving(items.length > 0 || note.trim() !== "", "The deal you built hasn't been sent.");

  const maxValue = useMemo(() => Math.max(1, ...hub.players.map((p) => p.value)), [hub.players]);
  const name = (id: string) => hub.teams.find((t) => t.id === id)?.name ?? "Team";
  const valueOf = (i: MultiItem) => {
    if (i.kind === "player") return hub.players.find((p) => p.playerId === i.id)?.value ?? 0;
    const pick = hub.picks.find((p) => p.pickId === i.id);
    return pick ? (maxValue * 0.35) / Math.max(1, pick.round) : 0; // rough, labeled estimate
  };
  const ledger = ledgerByTeam(teamIds, items, valueOf);
  const errors = validateMultiTrade(teamIds, items);

  function setTeamAt(index: number, id: string) {
    const prev = teamIds[index];
    const next = [...teamIds];
    next[index] = id;
    setTeamIds(next);
    setItems(items.filter((i) => i.from !== prev && i.to !== prev));
    if (picking === prev) setPicking(id);
  }
  function addTeam() {
    const free = others.find((t) => !teamIds.includes(t.id));
    if (free && teamIds.length < MAX_TRADE_TEAMS) setTeamIds([...teamIds, free.id]);
  }
  function removeTeam(id: string) {
    if (teamIds.length <= 3 || id === me) return;
    setTeamIds(teamIds.filter((t) => t !== id));
    setItems(items.filter((i) => i.from !== id && i.to !== id));
    if (picking === id) setPicking(me);
  }
  function toggle(kind: MultiItem["kind"], id: string, from: string) {
    if (items.some((i) => i.kind === kind && i.id === id)) {
      setItems(items.filter((i) => !(i.kind === kind && i.id === id)));
      return;
    }
    const idx = teamIds.indexOf(from);
    const to = teamIds[(idx + 1) % teamIds.length]!;
    setItems([...items, { kind, id, from, to }]);
  }
  function route(item: MultiItem, to: string) {
    setItems(items.map((i) => (i.kind === item.kind && i.id === item.id ? { ...i, to } : i)));
  }

  async function send() {
    if (errors.length) {
      toast.error(errors[0]);
      return;
    }
    setBusy(true);
    try {
      await propose({ data: { leagueId, proposerTeamId: me, teamIds, items, note } });
      logAction("Multi-team trade proposed");
      toast.success(`${teamIds.length}-team offer sent — every team has been notified.`);
      setItems([]);
      setNote("");
      await qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] });
      onSent?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send that trade.");
    } finally {
      setBusy(false);
    }
  }

  const pickingPlayers = hub.players.filter((p) => p.teamId === picking);
  const pickingPicks = hub.picks.filter((p) => p.teamId === picking);
  const label = (i: MultiItem) =>
    i.kind === "player"
      ? (hub.players.find((p) => p.playerId === i.id)?.name ?? "Player")
      : (hub.picks.find((p) => p.pickId === i.id)?.label ?? "Pick");

  return (
    <div className="space-y-3">
      <section className="panel space-y-2 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Teams in the deal · {teamIds.length}</p>
          {teamIds.length < MAX_TRADE_TEAMS && others.length >= teamIds.length && (
            <button type="button" onClick={addTeam} className="flex items-center gap-1 text-[11px] font-semibold text-primary">
              <Plus className="h-3.5 w-3.5" /> Add a team
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {teamIds.map((id, i) => (
            <div key={id} className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 ${picking === id ? "border-primary bg-primary/10" : "border-border bg-surface-2"}`}>
              {id === me ? (
                <button type="button" onClick={() => setPicking(id)} className="min-w-0 flex-1 truncate text-left text-[12px] font-bold">
                  {name(id)} <span className="text-[9px] font-semibold uppercase text-primary">You</span>
                </button>
              ) : (
                <>
                  <select
                    value={id}
                    onChange={(e) => setTeamAt(i, e.target.value)}
                    onFocus={() => setPicking(id)}
                    className="min-w-0 flex-1 truncate bg-transparent text-[12px] font-bold outline-none"
                    aria-label={`Team ${i + 1}`}
                  >
                    {others.filter((t) => t.id === id || !teamIds.includes(t.id)).map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  {teamIds.length > 3 && (
                    <button type="button" aria-label="Remove team" onClick={() => removeTeam(id)} className="text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-border p-2 [scrollbar-width:none]">
          {teamIds.map((id) => (
            <button key={id} type="button" onClick={() => setPicking(id)} className={`h-7 shrink-0 rounded-full px-3 text-[11px] font-semibold ${picking === id ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {name(id)}
            </button>
          ))}
        </div>
        <p className="px-3 pt-2 text-[11px] text-muted-foreground">Tap pieces {name(picking)} sends. Pick where each one goes below.</p>
        <ul className="max-h-72 divide-y divide-border overflow-y-auto">
          {pickingPlayers.map((p) => {
            const on = items.some((i) => i.kind === "player" && i.id === p.playerId);
            return (
              <li key={p.playerId}>
                <button type="button" disabled={p.status === "untouchable"} onClick={() => toggle("player", p.playerId, picking)} className={`flex w-full items-center gap-2 px-3 py-1.5 text-left disabled:opacity-40 ${on ? "bg-primary/10" : ""}`}>
                  <PlayerHead name={p.name} headshot={p.headshot} position={p.position} nflTeam={p.nflTeam} size={28} round />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.name}</span>
                  <PosChip position={p.position} />
                  {showGrade && <span className={`num rounded-md border px-1.5 text-[11px] font-black ${valueGradeTone(tradeValueGrade(p.value, maxValue))}`}>{tradeValueGrade(p.value, maxValue)}</span>}
                  <span className={`grid h-5 w-5 place-items-center rounded-full border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{on ? "✓" : ""}</span>
                </button>
              </li>
            );
          })}
          {pickingPicks.map((p) => {
            const on = items.some((i) => i.kind === "pick" && i.id === p.pickId);
            return (
              <li key={p.pickId}>
                <button type="button" onClick={() => toggle("pick", p.pickId, picking)} className={`flex w-full items-center gap-2 px-3 py-2 text-left ${on ? "bg-primary/10" : ""}`}>
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-dynasty/15 text-[9px] font-black text-dynasty">PK</span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{p.label}</span>
                  <span className={`grid h-5 w-5 place-items-center rounded-full border ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{on ? "✓" : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {items.length > 0 && (
        <section className="panel p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Where everything goes</p>
          <ul className="space-y-1.5">
            {items.map((i) => (
              <li key={`${i.kind}${i.id}`} className="flex items-center gap-1.5 text-[12px]">
                <span className="min-w-0 flex-1 truncate font-semibold">{label(i)}</span>
                <span className="shrink-0 text-muted-foreground">{name(i.from)}</span>
                <ArrowRight className="h-3 w-3 shrink-0 text-primary" />
                <select value={i.to} onChange={(e) => route(i, e.target.value)} className="h-7 max-w-[40%] rounded-md border border-border bg-surface-2 px-1 text-[12px] font-semibold" aria-label={`Destination for ${label(i)}`}>
                  {teamIds.filter((t) => t !== i.from).map((t) => (<option key={t} value={t}>{name(t)}</option>))}
                </select>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="grid gap-2 sm:grid-cols-2">
        {ledger.map((l) => {
          const v = VERDICT[l.verdict]!;
          const sends = items.filter((i) => i.from === l.teamId);
          const gets = items.filter((i) => i.to === l.teamId);
          const pct = Math.max(0, Math.min(100, Math.round((l.ratio / 2) * 100)));
          return (
            <article key={l.teamId} className="panel p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[13px] font-bold">{name(l.teamId)}</p>
                {showGrade && <span className={`text-[11px] font-bold uppercase ${v.tone}`}>{items.length ? v.label : "—"}</span>}
              </div>
              {showGrade && (
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
                </div>
              )}
              <p className="mt-1.5 text-[11px] text-muted-foreground"><span className="font-semibold text-foreground">Gets:</span> {gets.map(label).join(", ") || "nothing yet"}</p>
              <p className="text-[11px] text-muted-foreground"><span className="font-semibold text-foreground">Sends:</span> {sends.map(label).join(", ") || "nothing yet"}</p>
            </article>
          );
        })}
      </section>
      {hub.picks.length > 0 && <p className="px-1 text-[10px] text-muted-foreground">Draft picks count at an estimated value by round.</p>}

      <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the other managers (optional)" maxLength={500} className="min-h-16 text-sm" />
      {errors.length > 0 && items.length > 0 && <p className="text-[12px] text-destructive">{errors[0]}</p>}
      <Button type="button" className="h-11 w-full uppercase" disabled={busy || errors.length > 0} onClick={send}>
        <Send className="mr-1.5 h-4 w-4" /> Send {teamIds.length}-team offer
      </Button>
    </div>
  );
}
