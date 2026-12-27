/**
 * While he is on Park's menu choosing a team, what the game and the closet will ask for is fetched quietly, one
 * thing at a time and only when the phone has nothing else to do: the players' bodies and moves, the court's own
 * code, then the closet's finer player and clothes. About 4 MB the first time, nothing after that (the files are
 * kept for good under their own names). A first open on a poor line waited seven seconds for these at the closet.
 * Never on a phone that has asked to save data. The last step builds his paint for the closet ahead (closetAhead).
 */
import { aheadHeld } from "./court-ahead";
/** A game is open: the phone is the game's. Asked again every two seconds. */
const free = async (): Promise<void> => {
  while (aheadHeld()) await new Promise((ok) => setTimeout(ok, 2000));
};
async function closetAhead(): Promise<void> {
  await free();
  const [{ openStage }, { myOutfit }, { meOf }, { testSquad }] = await Promise.all([
    import("@/components/park/menu/squad-stage-view"),
    import("@/components/park/clothes/mine"),
    import("@/components/park/menu/closet"),
    import("@/lib/park/game/teams"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const stage = await openStage(canvas, 0);
  const me = { ...meOf(testSquad()[0]!), outfit: myOutfit() };
  stage.show([me]);
  const t0 = Date.now();
  while (!stage.there() && !aheadHeld() && Date.now() - t0 < 60000) await new Promise((ok) => setTimeout(ok, 250));
  // (He has opened a game meanwhile: put away, and the closet builds its own when he opens it.)
  if (aheadHeld()) return void stage.stop();
  // First the paint with only what he wears (that is what the closet opens on), then the one with everything that
  // hangs in it, which the closet builds behind him: both are in the phone's store before he gets there.
  await Promise.race([stage.ahead(me).catch(() => null), new Promise((ok) => setTimeout(ok, 60000))]);
  stage.stop();
}
/**
 * Football's Park menu: the Lot and the men's paint in street clothes are made ahead while he looks at the menu, on the
 * football stage itself, in a picture nobody sees. The stage is then put by (stage3d.ts parks it), and the game or the
 * catch practice he taps takes that very one: the Lot stands, the paint is built. Building that paint is the long wait
 * of a first visit (seconds on the phone's graphics chip, off the frame); a tap that comes before it is through takes
 * the stage as far as it has got and loses nothing. Returns what stops it: call it at his tap and when the menu goes.
 */
export function lotAhead(): () => void {
  let over = false;
  let stop = () => void (over = true);
  if (typeof window === "undefined" || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return stop;
  void (async () => {
    // (Only once the phone has nothing else to do: somebody passing through the page pays nothing for it.)
    await new Promise<void>((ok) => ("requestIdleCallback" in window ? void requestIdleCallback(() => ok(), { timeout: 2000 }) : void setTimeout(ok, 600)));
    if (over) return;
    const [stages, field, wear, outfits, mine, wardrobes, lot, men, down, plays, rules, draw, rng] = await Promise.all([
      import("@/components/rebuild/gameday/stage3d"),
      import("@/lib/park/field"),
      import("@/components/park/clothes/wear"),
      import("@/components/park/clothes/football-outfits"),
      import("@/components/park/clothes/mine"),
      import("@/components/park/clothes/wardrobes"),
      import("@/lib/park/football/lot/game"),
      import("@/lib/park/football/brain/men"),
      import("@/lib/park/football/down"),
      import("@/lib/park/football/plays"),
      import("@/lib/park/football/rules"),
      import("@/components/rebuild/gameday/draw"),
      import("@/lib/games/rng"),
    ]);
    // (A game somewhere has a field of its own already: not this one's business.)
    if (over || field.parkField() || !stages.canStage()) return;
    field.setParkField("lot");
    stop = () => {
      if (over) return;
      over = true;
      field.setParkField(null);
    };
    // (The clothes, the men and the Lot's own code come down side by side.)
    await Promise.all([wear.loadStreet(1), wear.loadStreet(2), stages.stageReady()]);
    if (over) return;
    const game = new lot.LotGame("night", 1);
    const worn = wear.dressGame(outfits.footballOutfits("night", [{ id: game.me.id }], mine.myOutfit(), game.me.id), wardrobes.roundUp);
    worn.on();
    const lent = stages.borrowStage(document.createElement("canvas"));
    stop = () => {
      if (over) return;
      over = true;
      // (He may look at the menu for a while: after three quarters of a minute it was thrown away, and he waited for all of it again.)
      lent.back(180_000);
      worn.off();
      field.setParkField(null);
    };
    lent.stage.resize(64, 32, 1);
    const [thrower, snapper, a, b] = game.mates;
    const sim = new down.ParkDown({
      off: down.lineupOf([thrower!, snapper!, game.me, a!, b!]),
      def: men.footballLineup(game.team, 5),
      play: plays.PARK_PLAYS[0]!,
      look: "man",
      men: 5,
      count: 2,
      los: rules.LOT.goal - 12,
      rng: rng.makeRng(1),
      heat: { o: 0, d: 0 },
    }).sim;
    const kit = draw.kitFor({ c: "#1d5fd0", c2: "#f4f5f7" }, { nick: "Practice", c: game.team.c, c2: game.team.c2 });
    // (A few men a picture are made, then the paints are built off the frame: `up` says when. Never longer than half a minute.)
    for (let i = 0; i < 300 && !over; i++) {
      lent.stage.aim({ fx: sim.qb.x, fy: sim.qb.y, back: 9, height: 5, ahead: 6, flip: false, lift: 0, speed: 7 }, 0.1, i === 0);
      lent.stage.frame(sim, kit, { clock: i / 10, shake: 0, toGo: 0, side: "o", me: game.me.id, plain: true }, 0.1);
      if (lent.stage.up && i > 3) break;
      await new Promise((ok) => setTimeout(ok, 100));
    }
    stop();
  })().catch(() => stop());
  return () => stop();
}
let begun = false;
export function warmPark(): void {
  if (begun || typeof window === "undefined") return;
  begun = true;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const idle = (f: () => void) =>
    "requestIdleCallback" in window
      ? void requestIdleCallback(f, { timeout: 3000 })
      : void setTimeout(f, 900);
  const steps: (() => Promise<unknown>)[] = [
    // The game first: that is what he came for.
    () => import("@/components/rebuild/athlete/athlete").then((m) => m.loadAthletes("nba")),
    () => import("@/components/rebuild/athlete/hero").then((m) => m.loadHero(2)),
    // (Not the league's players file: a Park game brings its own men and never reads it. Career fetches it itself.)
    () => import("@/components/rebuild/nba/gameday/court3d"),
    () => import("@/components/park/courts/park-scene"),
    // Then the closet: the code, the player made finely, what hangs in it.
    () => import("@/components/park/menu/closet"),
    () => import("@/components/park/menu/squad-stage-view"),
    () => import("@/components/rebuild/athlete/hero").then((m) => m.loadHero(0)),
    () => import("@/components/park/clothes/wear").then((m) => m.loadStreet(0)),
    // Last, his paint itself: the longest wait of a first open is the phone building it (seconds). Built here once, off
    // the frame, in a picture nobody sees, the very way the closet builds it. A phone that keeps what it has built
    // opens the closet without that wait; one that doesn't has lost nothing. (The game's own is built when it opens.)
    closetAhead,
  ];
  const next = (i: number) => {
    const step = steps[i];
    if (step)
      idle(
        () =>
          void free().then(step).then(
            () => next(i + 1),
            () => next(i + 1),
          ),
      );
  };
  next(0);
}
