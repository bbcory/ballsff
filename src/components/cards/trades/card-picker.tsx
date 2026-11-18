/**
 * Card picker for the trade builder and listings: search, sport/set/rarity filters,
 * quick toggles (spares, trade block, wishlist), multi-select with a running count.
 */
import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { finishRank, type Finish } from "@/lib/packs";
import { tradeBlockReason, holdLeftHours, wantMatches, type TradeSettings, type Want } from "@/lib/card-trade";
import type { SetCardView } from "@/lib/packs.server";
import { MiniCard, Pill } from "./trade-ui";

type Toggle = "all" | "spares" | "block" | "wanted";

export function CardPicker({
  cards,
  selected,
  onToggle,
  max,
  settings,
  wants = [],
  wantsLabel = "Wanted",
  toggles = ["all", "spares", "block"],
  empty = "No cards here.",
}: {
  cards: SetCardView[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  max: number;
  settings: TradeSettings;
  /** Cards matching these get a badge (their wishlist on your side, yours on theirs). */
  wants?: Want[];
  wantsLabel?: string;
  toggles?: Toggle[];
  empty?: string;
}) {
  const [q, setQ] = useState("");
  const [sport, setSport] = useState<"all" | "nfl" | "nba">("all");
  const [setId, setSetId] = useState("all");
  const [rare, setRare] = useState<"all" | "holo" | "ice" | "goldfoil">("all");
  const [toggle, setToggle] = useState<Toggle>("all");
  const [shown, setShown] = useState(60);

  const sets = useMemo(() => {
    const m = new Map<string, { id: string; name: string; n: number }>();
    for (const c of cards) m.set(c.setId, { id: c.setId, name: c.setName, n: c.setNumber });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [cards]);

  // Which copy of a print is a spare: every copy after the first (by serial).
  const spareIds = useMemo(() => {
    const by = new Map<string, SetCardView[]>();
    for (const c of cards) (by.get(c.printId) ?? by.set(c.printId, []).get(c.printId)!).push(c);
    const out = new Set<string>();
    for (const list of by.values()) {
      if (list.length < 2) continue;
      [...list].sort((a, b) => (a.serial ?? 1e9) - (b.serial ?? 1e9)).slice(1).forEach((c) => out.add(c.id));
    }
    return out;
  }, [cards]);

  const wanted = (c: SetCardView) => wants.some((w) => wantMatches(w, c));

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return cards
      .filter((c) => (sport === "all" || c.sport === sport) && (setId === "all" || c.setId === setId))
      .filter((c) => rare === "all" || finishRank(c.finish) >= finishRank(rare as Finish))
      .filter((c) => !term || c.name.toLowerCase().includes(term) || c.team.toLowerCase() === term)
      .filter((c) => toggle === "all" || (toggle === "spares" ? spareIds.has(c.id) : toggle === "block" ? c.onBlock : wanted(c)))
      .sort((a, b) =>
        Number(selected.has(b.id)) - Number(selected.has(a.id)) ||
        Number(wanted(b)) - Number(wanted(a)) ||
        Number(b.onBlock) - Number(a.onBlock) ||
        finishRank(b.finish) - finishRank(a.finish) ||
        b.bbScore - a.bbScore,
      );
  }, [cards, q, sport, setId, rare, toggle, spareIds, selected, wants]); // eslint-disable-line react-hooks/exhaustive-deps

  const chip = (on: boolean) => `h-7 shrink-0 rounded-md px-2.5 text-[11px] font-semibold uppercase ${on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`;
  const TOGGLE_LABEL: Record<Toggle, string> = { all: "All", spares: "Spares", block: "On block", wanted: wantsLabel };

  return (
    <div className="space-y-2">
      <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
        <Search className="h-4 w-4 shrink-0" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a player or team" aria-label="Search cards" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
      </label>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {toggles.map((t) => <button key={t} type="button" className={chip(toggle === t)} onClick={() => setToggle(t)}>{TOGGLE_LABEL[t]}</button>)}
        <span className="mx-0.5 w-px shrink-0 bg-border" />
        {(["all", "nba", "nfl"] as const).map((s) => <button key={s} type="button" className={chip(sport === s)} onClick={() => setSport(s)}>{s === "all" ? "Both" : s.toUpperCase()}</button>)}
        <span className="mx-0.5 w-px shrink-0 bg-border" />
        {([["all", "Any finish"], ["holo", "Chrome+"], ["ice", "Numbered"], ["goldfoil", "Gold+"]] as const).map(([k, l]) => <button key={k} type="button" className={chip(rare === k)} onClick={() => setRare(k)}>{l}</button>)}
        {sets.length > 1 && <span className="mx-0.5 w-px shrink-0 bg-border" />}
        {sets.length > 1 && <button type="button" className={chip(setId === "all")} onClick={() => setSetId("all")}>All sets</button>}
        {sets.length > 1 && sets.map((s) => <button key={s.id} type="button" className={chip(setId === s.id)} onClick={() => setSetId(s.id)}>{s.name}</button>)}
      </div>
      <p className="text-[11px] text-muted-foreground">{list.length.toLocaleString()} card{list.length === 1 ? "" : "s"} · {selected.size} picked{max ? ` of ${max}` : ""}</p>
      {list.length === 0 ? (
        <p className="rounded-xl bg-surface-2 p-5 text-center text-sm text-muted-foreground">{empty}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 desk:grid-cols-6">
          {list.slice(0, shown).map((c) => {
            const why = tradeBlockReason(c, settings);
            const on = selected.has(c.id);
            const full = !on && selected.size >= max;
            return (
              <MiniCard
                key={c.id}
                c={c}
                width={150}
                selected={on}
                dim={Boolean(why) || full}
                onClick={() => { if (!why && !full) onToggle(c.id); }}
                badge={
                  <>
                    <span className="flex flex-col items-start gap-0.5">
                      {on && <Pill tone="primary">Picked</Pill>}
                      {why === "hold" && <Pill tone="warn">{holdLeftHours(c.acquiredAt, settings)}h</Pill>}
                      {spareIds.has(c.id) && <Pill>Spare</Pill>}
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      {wanted(c) && <Pill tone="good">{wantsLabel}</Pill>}
                      {c.onBlock && <Pill>Block</Pill>}
                    </span>
                  </>
                }
              />
            );
          })}
        </div>
      )}
      {list.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 60)} className="h-10 w-full rounded-xl border border-border bg-surface-2 text-sm font-semibold">Show more</button>
      )}
    </div>
  );
}
