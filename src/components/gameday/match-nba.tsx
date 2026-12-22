/** A basketball match in Gameday. */
import { useCallback, useEffect, useState } from "react";
import { NbaOnlineMatch } from "@/components/rebuild/nba/gameday/online-match";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import { Loading } from "./loading";
import type { MatchProps } from "./match-nfl";

export function HoopMatch({ room, wire, onScore, onOver, onClose }: MatchProps) {
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => void loadNbaPack().then(setPack, () => setBad(true)), []);
  const done = useCallback((s: [number, number], left: boolean, dispute?: boolean) => onOver(s, left, !!dispute), [onOver]);
  if (!pack) return <Loading bad={bad} onClose={onClose} />;
  return <NbaOnlineMatch room={room} pack={pack} transport={wire} onScore={onScore} onDone={done} onClose={onClose} />;
}
