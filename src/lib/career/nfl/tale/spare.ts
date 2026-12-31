/** Career story · the small things of a nfl league season that nothing else is told in (../../tale/spare.ts): the ones both sports have and two of this one. Pure. */
import { spares, type Spare } from "../../tale/spare";
import { LATE } from "../../tale/spare-late";
import { QUIET } from "../../tale/spare-quiet";
import { SHARED } from "../../tale/spare-shared";
import type { TalePack } from "../../tale/types";

const by = (who: string) => (t: string) => ({ who, t });
const see = by("narrator");
const turf = by("The groundskeeper"), snap = by("The long snapper");
const OWN: Spare[] = [
  { id: "grass", place: "field", title: "His grass",
    lines: [turf("You see that brown patch? That's where you stop, every single week."), turf("I named it after you. It's not a compliment.")],
    say: [["I'll stop somewhere else.", [turf("No, then I've got two. Just stop gentler.")]], ["What's it going to take?", [turf("Seed, water and you having a bad month.")]]] },
  { id: "snapper", place: "locker", title: "Somebody new",
    lines: [snap("I've been on this team three years. Do you know my name?"), snap("It's okay. If people know it, it means I did something wrong.")],
    say: [["Of course I know it.", [see("He waits, very politely."), snap("That's all right. The kicker had to read it off my locker.")]], ["Tell me. I want to know.", [snap("It's Ted. Nobody's asked since my first day, so that was nice.")]]] },
];
export const SPARE: TalePack = { people: () => [], quiet: [], moments: spares("nfl", [...SHARED, ...QUIET, ...LATE, ...OWN]) };
