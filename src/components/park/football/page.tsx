/**
 * Football's Park page: the way into five on five at the Lot, from Gameday's football page (behind the same arcade switch as basketball's,
 * components/park/play.tsx). It reads what the phone remembers, opens a game against the team he taps, and takes him back here after it.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Sheet } from "@/components/gameday/parts";
import { FootballSide } from "@/components/park/menu/football-side";
import { lastLotTeam, lotRecord, phone } from "@/lib/park/football/lot/kept";

const game = () => import("./game");
const LotFootball = lazy(() => game().then((m) => ({ default: m.LotFootball })));

export function FootballPark({ onClose }: { onClose: () => void }) {
  const [on, setOn] = useState<{ team: string; seed: number } | null>(null);
  const done = useCallback(() => setOn(null), []);
  // (While he chooses, the game's own code is fetched ahead.)
  useEffect(() => void game().catch(() => undefined), []);
  // (Read again every time he comes back from a game.)
  const [record, last] = useMemo(() => (on ? [{}, undefined] : [lotRecord(phone()), lastLotTeam(phone())]), [on]);
  if (on)
    return (
      <Suspense fallback={null}>
        <LotFootball team={on.team} seed={on.seed} onLeave={done} />
      </Suspense>
    );
  return (
    <Sheet title="Park" onClose={onClose}>
      <FootballSide record={record} last={last ?? ""} onPlay={(team) => setOn({ team, seed: Math.floor(Math.random() * 1e6) })} />
    </Sheet>
  );
}
