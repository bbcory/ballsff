/**
 * Football's Park page: the way into five on five at the Lot, from Gameday's football page (behind the same arcade switch as basketball's,
 * components/park/play.tsx). It reads what the phone remembers, opens a game against the team he taps, and takes him back here after it.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/gameday/parts";
import { useParkClothes } from "@/components/park/clothes/in-game";
import type { Me } from "@/components/park/menu/closet";
import { FootballSide } from "@/components/park/menu/football-side";
import { useYou, YouCard } from "@/components/park/you";
import { heroLook } from "@/lib/career/hero-look";
import { lastLotTeam, lotRecord, phone } from "@/lib/park/football/lot/kept";
import { lotYou, type LotYou } from "@/lib/park/football/you";

const game = () => import("./game");
const LotFootball = lazy(() => game().then((m) => ({ default: m.LotFootball })));
const Closet = lazy(() => import("@/components/park/menu/closet").then((m) => ({ default: m.Closet })));
const closetMan = (p: LotYou): Me => ({ id: p.id, ht: p.ht, wt: p.wt, num: p.j, ...(p.look ? { look: { skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } as NonNullable<Me["look"]> } : {}) });

export function FootballPark({ onClose }: { onClose: () => void }) {
  const [on, setOn] = useState<{ team: string; seed: number; me: LotYou; practice?: boolean } | null>(null);
  const [closet, setCloset] = useState<Me | null>(null);
  const { picks, you, choose, sure } = useYou("nfl");
  const done = useCallback(() => setOn(null), []);
  useParkClothes();
  // (While he chooses, the game's own code is fetched ahead.)
  useEffect(() => void game().catch(() => undefined), []);
  // (And the Lot and the men's paint are made ahead on the stage the game will take: park/warm.ts. Stopped at his tap.)
  const ahead = useRef<() => void>(() => undefined);
  useEffect(() => {
    let gone = false;
    void import("@/components/park/warm").then((m) => !gone && (ahead.current = m.lotAhead()));
    return () => ((gone = true), ahead.current());
  }, []);
  /** Who he is, read as something opens: one tap, one opening. */
  const opens = useRef(false);
  const as = (then: (me: LotYou) => void) => {
    if (opens.current) return;
    opens.current = true;
    ahead.current();
    void sure()
      .then(lotYou)
      .then(then)
      .finally(() => (opens.current = false));
  };
  // (Read again every time he comes back from a game.)
  const [record, last] = useMemo(() => (on ? [{}, undefined] : [lotRecord(phone()), lastLotTeam(phone())]), [on]);
  if (on)
    return (
      <Suspense fallback={null}>
        <LotFootball team={on.team} seed={on.seed} me={on.me} practice={on.practice} onLeave={done} />
      </Suspense>
    );
  if (closet)
    return (
      <Suspense fallback={null}>
        <Closet me={closet} onClose={() => setCloset(null)} />
      </Suspense>
    );
  return (
    <Sheet title="Park" onClose={onClose}>
      {/* Free football's first piece (Park game's): him and a ball machine at the Lot, one tap from here. First on the page for now. */}
      <button type="button" onClick={() => as((me) => setOn({ team: "night", me, seed: Math.floor(Math.random() * 1e6), practice: true }))} className="mb-3 flex min-h-12 w-full items-center justify-between rounded-2xl border border-border bg-primary px-4 text-left font-bold text-primary-foreground">
        <span>Catch practice</span>
        <span className="text-[12px] font-semibold opacity-80">Run under it. Catch it.</span>
      </button>
      <FootballSide
        who={<YouCard sport="nfl" picks={picks} you={you} onPick={choose} onCloset={() => as((me) => setCloset(closetMan(me)))} />}
        record={record}
        last={last ?? ""}
        onPlay={(team) => as((me) => setOn({ team, me, seed: Math.floor(Math.random() * 1e6) }))}
      />
    </Sheet>
  );
}
