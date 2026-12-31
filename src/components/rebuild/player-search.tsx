/**
 * One search over every player in a franchise's league, on the League tab of all four sports (new look).
 * Name, team or position, from two letters, best first; a tap opens the player. It reads the save, so it works offline.
 */
import { useMemo, useState, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { findPlayers, playerIndex, type Found } from "@/lib/rebuild/name-search";
import { NameSearch } from "./kit";

export function PlayerSearch({ list, face, stamp, openPlayer, children }: { list: () => Found[]; /** His face, drawn only for the rows shown. */ face: (id: string) => ReactNode; stamp: unknown; openPlayer: (id: string) => void; children: ReactNode }) {
  const [q, setQ] = useState("");
  const on = q.trim().length >= 2;
  // (Built when somebody starts to type, and again when the save has changed.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const index = useMemo(() => (on ? playerIndex(list()) : []), [on, stamp]);
  if (!arcadeOn()) return <>{children}</>;
  const found = on ? findPlayers(index, q) : [];
  return (
    <>
      <NameSearch value={q} onChange={setQ} label="Player, team or position" className="mb-2" />
      {on ? (
        <ul className="rb-list">
          {found.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => openPlayer(p.id)} className="flex min-h-11 w-full items-center gap-3 py-2 text-left active:opacity-70">
                <span className="rb-num w-8 shrink-0 text-xl">{p.ovr}</span>
                {face(p.id)}
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight">{p.n}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.pos} · {p.team}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {found.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Nobody by that.</li>}
          {found.length === 40 && <li className="py-2 text-center text-xs text-muted-foreground">The best 40. Type more to narrow it.</li>}
        </ul>
      ) : (
        children
      )}
    </>
  );
}
