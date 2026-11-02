import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { LabPlayer } from "@/lib/lab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PlayerPicker({ players, excluded, onPick, position }: { players: LabPlayer[]; excluded: string[]; onPick: (p: LabPlayer) => void; position?: ((pos: string) => boolean) | undefined }) {
  const [term, setTerm] = useState("");
  const [pos, setPos] = useState("ALL");
  const results = useMemo(() => players.filter((p) => !excluded.includes(p.id) && (!position || position(p.pos)) && (pos === "ALL" || p.pos === pos) && `${p.name} ${p.team}`.toLowerCase().includes(term.toLowerCase())).sort((a, b) => b.week - a.week).slice(0, term ? 20 : 8), [players, excluded, position, pos, term]);
  return <div><div className="flex gap-2"><div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search players" placeholder="Find a player" value={term} onChange={(e) => setTerm(e.target.value)} className="pl-9" /></div>{!position && <select aria-label="Player position" className="rounded-md border border-border bg-surface px-2 text-sm" value={pos} onChange={(e) => setPos(e.target.value)}>{["ALL", "QB", "RB", "WR", "TE", "K", "DEF"].map((p) => <option key={p}>{p}</option>)}</select>}</div><div className="mt-2 max-h-64 overflow-y-auto divide-y divide-border">{results.map((p) => <Button key={p.id} variant="ghost" className="h-14 w-full justify-start gap-3 rounded-none px-1" onClick={() => { onPick(p); setTerm(""); }}>{p.headshot ? <img src={p.headshot} alt="" className="h-11 w-11 shrink-0 object-contain" /> : <span className="flex h-11 w-11 items-center justify-center bg-surface-2 font-display text-xl">{p.pos}</span>}<span className="min-w-0 text-left"><span className="block truncate font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.pos} · {p.team}</span></span></Button>)}{results.length === 0 && <p className="py-5 text-sm text-muted-foreground">No matching players.</p>}</div></div>;
}
export function SelectedPlayer({ player, onRemove, label }: { player: LabPlayer; onRemove: () => void; label?: string }) {
  return <div className="flex items-center gap-2 py-2">{player.headshot && <img src={player.headshot} alt="" className="h-10 w-10 object-contain" />}<div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{player.name}</p><p className="text-xs text-muted-foreground">{label ? `${label} · ` : ""}{player.pos} · {player.team}</p></div><Button variant="ghost" size="icon" aria-label={`Remove ${player.name}`} onClick={onRemove}><X className="h-4 w-4" /></Button></div>;
}