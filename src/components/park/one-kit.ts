/** Park · ONE ON ONE: what the game calls the man he plays. */
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import type { OneMan } from "@/lib/park/game/one";

/** On the boards, and on a shirt with letters, it is his own name in the new look, as yours says YOU (his team's letters told nobody who that was). */
export const oneKit = ({ team: t, player }: Pick<OneMan, "team" | "player">, arcade: boolean): CourtKit => ({
  c: t.c,
  c2: t.c2,
  ab: arcade ? player.n.toUpperCase() : t.ab,
  city: t.name,
  name: player.n,
});
