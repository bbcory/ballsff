// Park online: how long the line itself takes to get two phones together. Pretend phones on a made-up line; loading the court on a
// real phone is not in these numbers.
//   bun scripts/park/join.ts            through light.sh
import { makeRng } from "../../src/lib/games/rng";
import { PretendLine } from "../../src/lib/park/net/line";
import { ParkRoom } from "../../src/lib/park/net/room";

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
for (const ms of [30, 80, 150, 250])
  for (const lost of [0, 0.05]) {
    const into: number[] = [], on: number[] = [], wrong: number[] = [];
    for (const seed of SEEDS) {
      const line = new PretendLine(makeRng(seed), { ms, lost });
      let now = 0;
      const rooms: ParkRoom[] = [];
      const open = (k: number, make: boolean, code: string) => (rooms[k] = new ParkRoom({ wire: line.wire(k), code, me: { id: `id${k}`, name: `P${k}` }, make, foe: "sunday" }));
      const until = (done: () => boolean) => {
        const from = now;
        while (!done() && now - from < 30_000) (now += 20), line.advance(now), rooms.forEach((r) => r.tick(now));
        return (now - from) / 1000;
      };
      open(0, true, "HOOPS");
      until(() => now > 2000 + seed * 137);
      open(1, false, "HOOPS");
      into.push(until(() => rooms[1]!.state().at === "in" && rooms[0]!.state().members.length === 2));
      until(() => false === true || now % 1000 === 0);
      rooms[0]!.start(5);
      on.push(until(() => !!rooms[1]!.state().go));
      open(2, false, "NOPES");
      wrong.push(until(() => rooms[2]!.state().at === "none"));
    }
    const say = (a: number[]) => {
      const s = [...a].sort((x, y) => x - y);
      return `${s[10]!.toFixed(1)} (worst ${s[19]!.toFixed(1)})`;
    };
    console.log(`${ms} ms, ${lost * 100}% lost | code entered to both in the room ${say(into)} s | Play to the friend told ${say(on)} s | wrong code answered ${say(wrong)} s`);
  }
