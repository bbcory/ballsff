/** A football match in Gameday: the league as it stands today, handed to the match screen. */
import { useEffect, useMemo, useState } from "react";
import { OnlineMatch } from "@/components/rebuild/gameday/online-match";
import type { RoomView } from "@/lib/gameday/core.server";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newMatch } from "@/lib/rebuild/play/match";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { loadPack } from "@/lib/rebuild/store";
import { Loading } from "./loading";
import type { Wire } from "./live";

export interface MatchProps {
  room: RoomView;
  wire: Wire;
  onScore: (s: [number, number]) => void;
  onOver: (s: [number, number], left: boolean, dispute: boolean) => void;
  onClose: () => void;
}
export function BallMatch({ room, wire, onScore, onOver, onClose }: MatchProps) {
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => void loadPack().then(setPack, () => setBad(true)), []);
  const set = useMemo(() => {
    if (!pack) return null;
    const base = newSave(pack, 0, 0, 1);
    const t = [room.teams[0], room.teams[1] ?? 0] as const;
    const line = (i: number) => lineupFrom(autoDepth(rosterOf(base, i)), rosterOf(base, i));
    return { teams: [base.teams[t[0]], base.teams[t[1]]] as [(typeof base.teams)[number] | undefined, (typeof base.teams)[number] | undefined], lines: [line(t[0]), line(t[1])] as [ReturnType<typeof line>, ReturnType<typeof line>], start: newMatch(room.seed, room.rules) };
  }, [pack, room]);
  if (!set) return <Loading bad={bad} onClose={onClose} />;
  return <OnlineMatch matchId={room.id} seat={room.seat} start={set.start} teams={set.teams} lineups={set.lines} names={[room.names[0], room.names[1] ?? "Player"]} transport={wire} onScore={onScore} onOver={(s, dispute, left) => onOver(s, !!left, !!dispute)} onLeave={onClose} />;
}
