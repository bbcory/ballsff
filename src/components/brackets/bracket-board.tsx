/**
 * Bracket picker / viewer. Region tabs (plus Final Four / Finals when the
 * bracket has rounds across regions), rounds as columns. Tap a team to send it
 * through; later rounds fill from your picks. After games finish, right picks
 * turn green and busted picks are struck through.
 */
import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";

import { bracketGames, roundName, totalRounds, type BracketResults, type BracketStructure, type BracketTeam, type GameNode } from "@/lib/brackets";

type PickState = "right" | "wrong" | "open" | null;

function pickState(g: GameNode, team: BracketTeam | null, results: BracketResults | null): PickState {
  if (!team || g.pick !== team.code || !results) return null;
  if ((results.won[String(g.round)] ?? []).includes(team.code)) return "right";
  const out = results.out[team.code];
  if (out !== undefined && out <= g.round) return "wrong";
  return "open";
}

export function BracketBoard({ structure, picks, onPick, results, editable }: {
  structure: BracketStructure;
  picks: Record<string, string>;
  onPick?: ((key: string, code: string) => void) | undefined;
  results: BracketResults | null;
  editable: boolean;
}) {
  const games = useMemo(() => bracketGames(structure, picks), [structure, picks]);
  const hasFinals = structure.finalRounds.length > 0;
  const tabs = [...structure.regions.map((r, i) => ({ key: `r${i}`, label: r.name })), ...(hasFinals ? [{ key: "f", label: structure.finalRounds.length > 1 ? structure.finalRounds[0]! : structure.finalRounds[0]! }] : [])];
  const [tab, setTab] = useState(tabs[0]?.key ?? "r0");
  const regionIdx = tab.startsWith("r") ? Number(tab.slice(1)) : null;
  const shown = games.filter((g) => (regionIdx === null ? g.region === null : g.region === regionIdx));
  const rounds = [...new Set(shown.map((g) => g.round))].sort((a, b) => a - b);
  const eliminated = (code: string) => results?.out[code] !== undefined;

  const regionDone = (ri: number) => games.filter((g) => g.region === ri && !g.bye).every((g) => g.pick);

  return (
    <div>
      {tabs.length > 1 && (
        <div className="mb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((t, i) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-semibold ${tab === t.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {t.label}{t.key.startsWith("r") && regionDone(i) ? " ✓" : ""}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-x-auto no-scrollbar rounded-xl border border-border bg-surface">
        <div className="flex min-w-max gap-2.5 p-2.5">
          {rounds.map((r) => (
            <div key={r} className="flex w-[150px] shrink-0 flex-col">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{roundName(structure, r)} <span className="text-primary">{structure.points[r] ? `· ${structure.points[r]}` : ""}</span></p>
              <div className="flex flex-1 flex-col justify-around gap-2">
                {shown.filter((g) => g.round === r).map((g) => (
                  <div key={g.key} className={`overflow-hidden rounded-lg border bg-surface-2 ${r === totalRounds(structure) - 1 ? "border-primary/60" : "border-border"}`}>
                    {g.bye ? (
                      <TeamRow team={g.a ?? g.b} note="Bye" state={null} picked={false} disabled eliminated={false} />
                    ) : (
                      [g.a, g.b].map((t, idx) => (
                        <div key={idx} className={idx === 1 ? "border-t border-border" : ""}>
                          <TeamRow team={t} state={pickState(g, t, results)} picked={!!t && g.pick === t.code} disabled={!editable || !t}
                            eliminated={!!t && eliminated(t.code) && g.pick !== t.code && (results?.out[t.code] ?? 99) < g.round}
                            onClick={t && editable && onPick ? () => onPick(g.key, t.code) : undefined} />
                        </div>
                      ))
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TeamRow({ team, state, picked, disabled, onClick, note, eliminated }: { team: BracketTeam | null; state: PickState; picked: boolean; disabled: boolean; onClick?: (() => void) | undefined; note?: string; eliminated: boolean }) {
  const tone = state === "right" ? "bg-success/15" : state === "wrong" ? "bg-destructive/10" : picked ? "bg-primary/15" : "";
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      className={`flex w-full items-center gap-1.5 px-2 py-1.5 text-left disabled:cursor-default ${tone} ${eliminated ? "opacity-40" : ""}`}>
      <span className="num w-4 shrink-0 text-[10px] font-bold text-muted-foreground">{team?.seed ?? ""}</span>
      {team?.logo ? <img decoding="async" src={team.logo} alt="" className="h-4 w-4 shrink-0 object-contain" loading="lazy" /> : <span className="h-4 w-4 shrink-0" />}
      <span className={`min-w-0 flex-1 truncate text-[12px] ${picked ? "font-bold" : team ? "font-medium" : "italic text-muted-foreground"} ${state === "wrong" ? "line-through" : ""}`}>
        {team ? team.name : "—"}
      </span>
      {note ? <span className="text-[9px] font-bold uppercase text-muted-foreground">{note}</span> : null}
      {state === "right" && <Check className="h-3.5 w-3.5 shrink-0 text-success" />}
      {state === "wrong" && <X className="h-3.5 w-3.5 shrink-0 text-destructive" />}
    </button>
  );
}
