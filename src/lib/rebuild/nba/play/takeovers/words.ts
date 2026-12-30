/**
 * Rebuild NBA · Gameday — what each takeover says of itself: what to do with it, not that something is "better". Pure. Said only where its kind works the
 * new way (base.ts LIVE); until then the old line stands (career/nba/engine/slices.ts).
 */
import { LIVE, OWN, type OwnId } from "./base";

const WORDS: Record<OwnId, string> = {
  "sig.downhill": "Dribble moves don't slow you down. Make one on the run and keep going at the rim.",
  "hot.fin": "Run at the rim and dunk from the lit line.",
  "pure.fin": "Go up into your man and he bounces off. Not if he is standing still in front of you.",
  "sig.zone": "Make a jump shot and that spot lights up. From there, green counts as gold.",
  "hot.sht": "Keep holding SHOOT and you hang in the air until a second gold comes.",
  "pure.sht": "The floor is lit up to half court. Shoot from anywhere in it like a normal three.",
  "sig.maestro": "Throw it up to anybody near the rim with a ring under him, even if he is covered.",
  "hot.ply": "Two different dribble moves in a row can put your man on the floor.",
  "pure.ply": "Open teammates glow. Pass to one and he shoots right away.",
  "sig.lockin": "Cut your man off and his dribble is dead: he can only pass or shoot. A big man: shots near you are harder, and you hold your ground against a back-down or a drive.",
  "hot.def": "Press BLOCK from across the lane and you fly over to the shot.",
  "pure.def": "Miss a steal and you're not beaten. Reach again.",
  "sig.glass": "A ring shows you where the rebound comes down. Get there first.",
  "hot.reb": "Didn't get it? Jump again on the way down, before you land.",
  "pure.reb": "Grab the rebound and pass at once: it flies up the floor to your runner.",
};
export const wordsOf = (id: string): string | undefined => (id in OWN && LIVE.has(OWN[id as OwnId].kind) ? WORDS[id as OwnId] : undefined);
/** Has these say the new line wherever theirs is read, as soon as (and only while) their kind is live. */
export function reword(all: readonly ({ id: string; note: string } | undefined)[]): void {
  for (const a of all) {
    if (!a || !(a.id in OWN)) continue;
    const old = a.note;
    Object.defineProperty(a, "note", { enumerable: true, configurable: true, get: () => wordsOf(a.id) ?? old });
  }
}
