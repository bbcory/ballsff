/** Multiplayer Games record on a profile: 1v1 wins–losses, streak and rooms. */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Swords } from "lucide-react";

import { gamesRecordOf } from "@/lib/games-rooms.functions";
import { recordLine } from "@/lib/games/rooms";

export function ProfileGamesRecord({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["games", "record", userId], queryFn: () => gamesRecordOf({ data: { userId } }), staleTime: 60_000 });
  const r = q.data;
  const played = r ? r.wins + r.losses + r.ties + r.rooms.played : 0;
  return (
    <Link to="/games/play" search={{ kind: undefined, code: undefined }} className="mt-2 flex items-center gap-3 rounded-lg border border-border bg-surface-1 p-3">
      <Swords className="h-6 w-6 text-primary" />
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase text-muted-foreground">Games 1v1 record</span>
        <span className="block font-display text-xl leading-none tabular-nums">{r ? recordLine(r) : "–"}</span>
      </span>
      <span className="text-right text-[11px] text-muted-foreground">
        {r && r.streak.kind && r.streak.count > 1 ? <span className="block">{r.streak.count}{r.streak.kind} streak</span> : null}
        {r && r.rooms.played ? <span className="block">Rooms: {r.rooms.wins} won of {r.rooms.played}</span> : played === 0 ? <span className="block">Play a friend</span> : null}
      </span>
    </Link>
  );
}
