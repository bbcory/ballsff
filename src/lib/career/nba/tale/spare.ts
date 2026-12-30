/** Career story · the small things of a nba league season that nothing else is told in (../../tale/spare.ts): the ten of both sports and two of this one. Pure. */
import { spares, type Spare } from "../../tale/spare";
import { SHARED } from "../../tale/spare-shared";
import type { TalePack } from "../../tale/types";

const by = (who: string) => (t: string) => ({ who, t });
const see = by("narrator");
const mop = by("The floor sweeper"), singer = by("The anthem singer");
const OWN: Spare[] = [
  { id: "mop", place: "gym", title: "Wet spot",
    lines: [mop("Don't step there, I just did it. I've done this floor nineteen years."), mop("You're the only one who goes around. The rest of them walk right through.")],
    say: [["I don't want to make you do it twice.", [mop("See, somebody raised you. You can shoot when it's dry.")]], ["Who's the worst?", [mop("I'm not saying. He's tall, and he wears slides.")]]] },
  { id: "anthem", place: "tunnel", title: "The high note",
    lines: [singer("I'm singing before your game, and I'm really scared of the high part."), singer("Do you get like this? You walk out there like it's your kitchen.")],
    say: [["Every single night.", [singer("Really? Okay, that helps a lot more than the tea did.")]], ["Just aim for the back row.", [see("She says it to herself twice on the way out."), singer("Back row. Sorry in advance, back row.")]]] },
];
export const SPARE: TalePack = { people: () => [], quiet: [], moments: spares("nba", [...SHARED, ...OWN]) };
