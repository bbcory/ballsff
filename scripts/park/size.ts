/** Park online: how big the picture sent is, six men against ten (the Old Gym). `bun scripts/park/size.ts` */
import { gymRun } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { gymSetup } from "@/lib/park/net/gym";
import { SquadGame } from "@/lib/park/net/park-kit";

const sizes = (g: SquadGame) => {
  const all: number[] = [];
  for (let n = 0; n < 3600; n++) {
    g.step();
    if (n % 6 === 0) all.push(JSON.stringify(g.picture()).length);
  }
  all.sort((a, b) => a - b);
  return { usual: all[all.length >> 1], most: all[all.length - 1] };
};
const six = sizes(
  new SquadGame(
    { seed: 5, squad: PARK_TEAMS[1]!.players, seats: [0, 1, 2], foe: PARK_TEAMS[0]!.id },
    null,
  ),
);
const ten = sizes(new SquadGame(gymSetup(5, gymRun(5), 3), null));
console.log("six men:", six, "ten men:", ten);
