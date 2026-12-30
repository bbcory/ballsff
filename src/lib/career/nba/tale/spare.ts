/** Career story · the small things of a nba league season that nothing else is told in (../../tale/spare.ts): the ones both sports have and twelve of this one. Pure. */
import { spares, type Spare } from "../../tale/spare";
import { LATE } from "../../tale/spare-late";
import { QUIET } from "../../tale/spare-quiet";
import { SHARED } from "../../tale/spare-shared";
import type { TalePack } from "../../tale/types";

const by = (who: string) => (t: string) => ({ who, t });
const see = by("narrator");
const mop = by("The floor sweeper"), singer = by("The anthem singer");
const rims = by("The rim checker"), balls = by("The ball man"), organ = by("The organ player"), suit = by("The mascot"), usher = by("An usher");
const driver = by("The bus driver"), stats = by("The scorekeeper"), trainer = by("The trainer"), corn = by("The popcorn seller"), nets = by("The net guy");
const OWN: Spare[] = [
  { id: "mop", place: "gym", title: "Wet spot",
    lines: [mop("Don't step there, I just did it. I've done this floor nineteen years."), mop("You're the only one who goes around. The rest of them walk right through.")],
    say: [["I don't want to make you do it twice.", [mop("See, somebody raised you. You can shoot when it's dry.")]], ["Who's the worst?", [mop("I'm not saying. He's tall, and he wears slides.")]]] },
  { id: "anthem", place: "tunnel", title: "The high note",
    lines: [singer("I'm singing before your game, and I'm really scared of the high part."), singer("Do you get like this? You walk out there like it's your kitchen.")],
    say: [["Every single night.", [singer("Really? Okay, that helps a lot more than the tea did.")]], ["Just aim for the back row.", [see("She says it to herself twice on the way out."), singer("Back row. Sorry in advance, back row.")]]] },
  { id: "rims", place: "gym", title: "Game height",
    lines: [rims("I measure these every morning. This one's off by a quarter inch."), rims("Did you hang on it yesterday? I'm not mad. I just want to know who.")],
    say: [["It might've been me.", [rims("Might've. It's got your whole handprint on it, but okay.")]], ["It was the big guy.", [rims("He says it was you. I'm gonna need you two in the same room.")]]] },
  { id: "ballbag", place: "locker", title: "Thirty balls",
    lines: [balls("There's thirty balls on the rack and I count twenty-nine."), balls("I've looked in the showers, the bus, everywhere. Did one go home with you?")],
    say: [["I signed it for a kid.", [balls("Aw, man. Okay, that's a good one. I still gotta write it down.")]], ["Check the trainer's room.", [see("It's under the table, with a bag of ice on it."), balls("Who ices a ball?")]]] },
  { id: "organ", place: "tunnel", title: "Your song",
    lines: [organ("I play the organ. I've been trying to figure out your song."), organ("Are you more of a bum-bum-BAH guy, or something slower?")],
    say: [["Bum-bum-BAH. Obviously.", [organ("That's what I hoped. The slow one was making me sad.")]], ["Surprise me.", [organ("Don't say that to an organ player. We've been waiting years.")]]] },
  { id: "mascot", place: "locker", title: "Head off",
    lines: [see("The mascot's sitting on the bench with the big head in their lap."), suit("Can I ask you something? Do people like me, or do they like the head?")],
    say: [["They like you in it.", [suit("Yeah? Okay. It's really hot in there, so that helps.")]], ["Honestly? The head.", [suit("I figured. It's got better eyelashes than I do.")]]] },
  { id: "usher", place: "gym", title: "Wrong seat",
    lines: [usher("Before you warm up, a man in row three says that's your seat."), usher("It's not. You don't have a seat. You work here.")],
    say: [["Let him have it.", [usher("I already did. He brought a cushion.")]], ["Tell him I'll sit after.", [usher("He'll wait, too. He's the waiting kind.")]]] },
  { id: "shoe", place: "bus", title: "Road trip",
    lines: [driver("Hey, before we pull out. Somebody's shoe is riding up front by itself."), driver("Size is big. It's been in that seat since Tuesday.")],
    say: [["That's the center's.", [driver("Well, tell him it doesn't get its own seat on my bus.")]], ["Let it ride.", [driver("Fine. But it's buckling up like everybody else.")]]] },
  { id: "stats", place: "office", title: "One rebound",
    lines: [stats("I'm the one who keeps the book. You've been asking about a rebound."), stats("I watched it nine times. It touched your pinky and then somebody's knee.")],
    say: [["A pinky counts.", [stats("Not on my sheet it doesn't. You need the whole hand to mean it.")]], ["Forget it, keep it.", [see("She looks a little let down."), stats("Oh. I brought the video and everything.")]]] },
  { id: "towel", place: "training", title: "Cold tub",
    lines: [trainer("Ten minutes in the tub. You did four and started singing."), trainer("Singing doesn't make it count faster. Who told you that?")],
    say: [["The vet told me.", [trainer("He does two and tells everybody ten. Get back in.")]], ["It was a good song.", [trainer("It was not. Six more minutes, and you can hum.")]]] },
  { id: "popcorn", place: "tunnel", title: "Popcorn guy",
    lines: [corn("I sell popcorn in section eight. You ran into my tray in the second."), corn("It's fine! Best night I've had. They all bought a new one.")],
    say: [["Want me to do it again?", [corn("Could you? Maybe the other aisle, my cousin works over there.")]], ["Let me pay for it.", [corn("No way. Just sign the empty bucket and we're even.")]]] },
  { id: "net", place: "gym", title: "New nets",
    lines: [nets("I just hung a new net. You're the first one shooting on it."), nets("Make it snap. If it don't snap, I hung it wrong.")],
    say: [["Watch this.", [see("It snaps. He closes his eyes to hear it."), nets("There it is. I can go home now.")]], ["What if I miss?", [nets("Then we don't learn anything, and I'm standing here all day.")]]] },
];
export const SPARE: TalePack = { people: () => [], quiet: [], moments: spares("nba", [...SHARED, ...QUIET, ...LATE, ...OWN]) };
