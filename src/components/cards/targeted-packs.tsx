/**
 * Team and Player packs on the Packs page: pick a team (with its card count and best game)
 * or a player (your Player Cards first, or search anyone), see what's in his pool, open.
 * The pack art is the live set's pack with a team or player banner across it.
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Coins, Loader2, Lock, Search, Shield, Swords, User, Users, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { myLockerQuery } from "@/lib/cards-queries";
import { getPackTeams, getPlayerPackInfo } from "@/lib/packs.functions";
import { searchScores } from "@/lib/scores-search.functions";
import { CARD_SPORT_LABEL, isCardSport, type CardSport } from "@/lib/cards";
import { PACK_KIND_LABEL, boostedOdds, FINISH_LABEL, type CardSetInfo, type PackKind } from "@/lib/packs";
import type { PackType } from "@/lib/pack-types";
import { PackArt, packSpec } from "./set-card-art";

type TypeInfo = {
  enabled: boolean;
  prices: Record<PackKind, number>;
  limit: number;
  unlimited: boolean;
  perSport: boolean;
  left: Record<CardSport, number>;
  luck: number;
  pity: boolean;
  inserts: boolean;
  moments: boolean;
  black: boolean;
};

export type TargetOpen = { kind: PackKind; type: Exclude<PackType, "regular">; target: string; label: string };

function useDebounced(v: string, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

/** The pack with a banner: team code in team colors, or the player's number and name. */
export function TargetedPackArt({ set, kind, banner, color, width = 210 }: { set: CardSetInfo; kind: PackKind; banner: { big: string; small: string }; color?: string | undefined; width?: number }) {
  const c = color && /^#[0-9a-f]{6}$/i.test(color) ? color : set.color;
  return (
    <div className="relative mx-auto" style={{ width }}>
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-full blur-2xl" style={{ background: `radial-gradient(circle, ${c}66, transparent 70%)` }} />
      <PackArt spec={packSpec(set, kind)} width={width} className="mx-auto animate-[packFloat_3.4s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute inset-x-[8%] top-[56%] -translate-y-1/2 -rotate-3 rounded-md border border-white/40 px-2 py-1.5 text-center shadow-lg" style={{ background: `linear-gradient(135deg, ${c}, color-mix(in oklab, ${c} 55%, black))` }}>
        <p className="font-display text-[clamp(18px,9vw,34px)] uppercase leading-none tracking-wide" style={{ color: "#fff", textShadow: "0 2px 6px rgba(0,0,0,.45)" }}>{banner.big}</p>
        <p className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: "rgba(255,255,255,.85)" }}>{banner.small}</p>
      </div>
    </div>
  );
}

function OddsNote({ info }: { info: TypeInfo }) {
  const bits: string[] = [];
  if (info.luck > 1) {
    const o = boostedOdds(info.luck);
    bits.push(`${info.luck}× luck: Holo+ ${Math.round((1 - o.base) * 1000) / 10}%, Gold Foil+ ${Math.round((o.goldfoil + o.molten + o.super + o.black + o.moment) * 1000) / 10}%`);
  } else bits.push("Same odds as Regular packs");
  if (!info.pity) bits.push("doesn't count toward guarantees");
  if (!info.moments) bits.push("no Moments");
  if (!info.black) bits.push(`no ${FINISH_LABEL.black}`);
  if (!info.inserts) bits.push("no inserts");
  return <p className="text-center text-[11px] text-muted-foreground">{bits.join(" · ")}</p>;
}

function OpenButton({ info, kind, sport, balance, disabled, onOpen, label }: { info: TypeInfo; kind: PackKind; sport: CardSport; balance: number; disabled: boolean; onOpen: () => void; label: string }) {
  const price = info.prices[kind];
  const left = info.left[sport];
  const canBuy = !disabled && left > 0 && balance >= price;
  return (
    <div className="grid gap-1.5">
      <Button type="button" className="h-12 text-base" disabled={!canBuy} onClick={onOpen}>
        <Coins className="h-4 w-4" /> Open {label} · {price.toLocaleString()} BB
      </Button>
      <p className="text-center text-[11px] text-muted-foreground">
        {info.unlimited ? "No daily limit on your account" : left > 0 ? `${left} of ${info.limit} left today${info.perSport ? ` for ${CARD_SPORT_LABEL[sport]}` : ""}` : `Today's ${info.perSport ? `${CARD_SPORT_LABEL[sport]} ` : ""}limit is used — more tomorrow`}
        {left > 0 && balance < price ? ` · you have ${balance.toLocaleString()} BB` : ""}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------- team */

export function TeamPacks({ set, info, balance, onOpen }: { set: CardSetInfo; info: TypeInfo; balance: number; onOpen: (o: TargetOpen) => void }) {
  const [kind, setKind] = useState<PackKind>("nba");
  const [team, setTeam] = useState<string | null>(null);
  const teams = useQuery({ queryKey: ["cards", "pack-teams", kind], queryFn: () => getPackTeams({ data: { kind } }), staleTime: 10 * 60_000 });
  const sport: CardSport = kind === "nba" ? "nba" : "nfl";
  const pick = (teams.data ?? []).find((t) => t.code === team) ?? null;
  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
        {(["nba", "nfl_off", "nfl_def"] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setKind(k); if (k === "nba" || kind === "nba") setTeam(null); }} className={`flex h-10 flex-1 flex-col items-center justify-center rounded-md leading-tight ${kind === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            <span className="flex items-center gap-1">{k === "nfl_off" ? <Swords className="h-3 w-3" /> : k === "nfl_def" ? <Shield className="h-3 w-3" /> : null}{PACK_KIND_LABEL[k]}</span>
            <span className="text-[9px] opacity-80">{info.prices[k].toLocaleString()} BB</span>
          </button>
        ))}
      </div>
      {kind !== "nba" && <p className="text-center text-[11px] text-muted-foreground">Offense and Defense share the NFL daily limit.</p>}

      {pick ? (
        <TargetedPackArt set={set} kind={kind} color={pick.color} banner={{ big: pick.code, small: `${kind === "nba" ? "Team pack" : kind === "nfl_off" ? "Offense team pack" : "Defense team pack"}` }} />
      ) : (
        <div className="flex h-44 items-center justify-center rounded-2xl border border-dashed border-border text-center text-sm text-muted-foreground">
          <span><Users className="mx-auto mb-1 h-6 w-6" />Pick a team below</span>
        </div>
      )}
      {pick && (
        <div className="grid grid-cols-3 gap-1.5 text-center">
          {[["Cards in pool", pick.cards], ["Players", pick.players], ["Best game", pick.best.toFixed(1)]].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg bg-surface-2 p-2"><p className="font-display text-lg leading-none">{v}</p><p className="mt-1 text-[9px] font-semibold uppercase text-muted-foreground">{l}</p></div>
          ))}
        </div>
      )}
      {pick && <OpenButton info={info} kind={kind} sport={sport} balance={balance} disabled={false} label={`${pick.code} pack`} onOpen={() => onOpen({ kind, type: "team", target: pick.code, label: `${pick.code} ${PACK_KIND_LABEL[kind]}` })} />}
      {pick && <OddsNote info={info} />}

      <section>
        <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Teams</p>
        {teams.isLoading ? (
          <p className="flex items-center gap-2 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading teams…</p>
        ) : (teams.data ?? []).length === 0 ? (
          <p className="rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground">No teams have enough games for a pack yet.</p>
        ) : (
          <div className="grid grid-cols-4 gap-1.5 desk:grid-cols-8">
            {(teams.data ?? []).map((t) => {
              const on = t.code === team;
              const c = t.color || "#555";
              return (
                <button key={t.code} type="button" onClick={() => setTeam(t.code)} className={`relative overflow-hidden rounded-xl border py-2 text-center transition ${on ? "border-transparent ring-2 ring-primary" : "border-border"}`} style={{ background: `linear-gradient(160deg, ${c}${on ? "" : "55"}, transparent 85%)` }}>
                  <p className="font-display text-lg leading-none" style={on ? { color: "#fff" } : undefined}>{t.code}</p>
                  <p className={`mt-0.5 text-[9px] font-semibold ${on ? "text-white/80" : "text-muted-foreground"}`}>{t.cards} cards</p>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

/* ----------------------------------------------------------------- player */

export function PlayerPacks({ set, info, balance, onOpen }: { set: CardSetInfo; info: TypeInfo; balance: number; onOpen: (o: TargetOpen) => void }) {
  const { user } = useAuth();
  const [sport, setSport] = useState<CardSport>("nba");
  const [pick, setPick] = useState<{ athleteId: string; name: string } | null>(null);
  const [term, setTerm] = useState("");
  const q = useDebounced(term.trim());
  const locker = useQuery({ ...myLockerQuery(), enabled: Boolean(user) });
  const mine = (locker.data?.cards ?? []).filter((c) => c.sport === sport);
  const search = useQuery({ queryKey: ["cards", "search", q], queryFn: () => searchScores({ data: { q } }), enabled: q.length >= 2, staleTime: 5 * 60_000 });
  const hits = (search.data?.hits ?? []).filter((h) => h.kind === "player" && isCardSport(h.sport) && h.sport === sport).slice(0, 8);
  const probeKind: PackKind = sport === "nba" ? "nba" : "nfl_off";
  const detail = useQuery({
    queryKey: ["cards", "player-pack", sport, pick?.athleteId],
    queryFn: () => getPlayerPackInfo({ data: { kind: probeKind, athleteId: pick!.athleteId } }),
    enabled: Boolean(pick),
    staleTime: 60_000,
  });
  const d = detail.data;
  const blocked = d ? !d.eligible || (d.requireCard && !d.ownsCard) : true;

  return (
    <div className="space-y-3">
      <div className="flex gap-1 rounded-lg bg-surface-2 p-1 text-[11px] font-semibold uppercase">
        {(["nba", "nfl"] as const).map((s) => (
          <button key={s} type="button" onClick={() => { setSport(s); setPick(null); }} className={`flex h-10 flex-1 flex-col items-center justify-center rounded-md leading-tight ${sport === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            <span>{CARD_SPORT_LABEL[s]}</span>
            <span className="text-[9px] opacity-80">{(s === "nba" ? info.prices.nba : info.prices.nfl_off).toLocaleString()} BB</span>
          </button>
        ))}
      </div>

      {pick && d ? (
        <>
          <TargetedPackArt set={set} kind={d.kind} banner={{ big: d.jersey ? `#${d.jersey}` : d.team || "★", small: d.name }} />
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[["Games", d.games], ["Holo+", d.tiers.holo], ["Numbered", d.tiers.ice], ["Gold+", d.tiers.goldfoil]].map(([l, v]) => (
              <div key={String(l)} className="rounded-lg bg-surface-2 p-2"><p className="font-display text-lg leading-none">{v}</p><p className="mt-1 text-[9px] font-semibold uppercase text-muted-foreground">{l}</p></div>
            ))}
          </div>
          <p className="text-center text-[11px] text-muted-foreground">Every card is one of his {d.games} card-worthy games this season (BB Score 30+). Numbers show how many games can make each finish.</p>
          {!d.eligible && <p className="rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground">He needs {d.minGames} card-worthy games for a pack (has {d.games}).</p>}
          {d.eligible && d.requireCard && !d.ownsCard && <p className="flex items-center justify-center gap-1.5 rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground"><Lock className="h-3.5 w-3.5" /> Own his Player Card to open his pack.</p>}
          <OpenButton info={info} kind={d.kind} sport={sport} balance={balance} disabled={blocked} label={`${d.name.split(" ").slice(-1)[0] ?? "his"} pack`} onOpen={() => onOpen({ kind: d.kind, type: "player", target: d.athleteId, label: `${d.name} Player` })} />
          <OddsNote info={info} />
          <button type="button" onClick={() => setPick(null)} className="w-full text-center text-[12px] font-semibold text-primary">Pick someone else</button>
        </>
      ) : pick && detail.isLoading ? (
        <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking his games…</p>
      ) : (
        <>
          <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
            <Search className="h-4 w-4" />
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder={`Search any ${CARD_SPORT_LABEL[sport]} player`} className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
            {term && <button type="button" onClick={() => setTerm("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
          </label>
          {q.length >= 2 && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {search.isLoading && <li className="flex items-center gap-2 p-3 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Searching…</li>}
              {!search.isLoading && hits.length === 0 && <li className="p-3 text-[12px] text-muted-foreground">No {CARD_SPORT_LABEL[sport]} players match.</li>}
              {hits.map((h) => (
                <li key={h.id}><button type="button" className="flex w-full items-center gap-2 p-3 text-left active:bg-surface-2" onClick={() => { setPick({ athleteId: String(h.id), name: h.name }); setTerm(""); }}>
                  <User className="h-4 w-4 text-muted-foreground" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.name}</span><span className="truncate text-[11px] text-muted-foreground">{h.subtitle}</span>
                </button></li>
              ))}
            </ul>
          )}
          {mine.length > 0 && (
            <section>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Your {CARD_SPORT_LABEL[sport]} Player Cards</p>
              <div className="flex flex-wrap gap-1.5">
                {mine.slice(0, 30).map((c) => (
                  <button key={c.id} type="button" onClick={() => setPick({ athleteId: c.athleteId, name: c.name })} className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[12px] font-semibold">
                    {c.jersey ? <span className="mr-1 text-muted-foreground">#{c.jersey}</span> : null}{c.name}
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="rounded-2xl border border-dashed border-border p-4 text-center text-[12px] text-muted-foreground">
            Three cards, all one player. {info.unlimited ? "" : `${info.limit} a day.`} Pick a player to see how many games are in his pool.
          </div>
        </>
      )}
    </div>
  );
}
