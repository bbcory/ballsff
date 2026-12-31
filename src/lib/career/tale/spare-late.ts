/** Career story · the spares of a long career: age, the men coming up behind him, what has added up, whether to go on. Late in a career only (spare.ts). No sport, play or number. Pure. */
import type { TaleLine } from "./types";
import type { Spare } from "./spare";

const by = (who: string) => (t: string): TaleLine => ({ who, t });
const see = by("narrator");
const kid = by("The new kid"), gear = by("The equipment man"), doc = by("The team doctor"), media = by("The media intern"), gate = by("The old gate man");
const rub = by("The massage therapist"), driver = by("The bus driver"), trainer = by("The trainer"), dad = by("A man with his son"), mail = by("The mail carrier");
const shoe = by("Shoe repair man"), cook = by("The night cook");

const list: Spare[] = [
  { id: "poster", place: "locker", title: "On the wall",
    lines: [kid("Don't get weird about it, but I had your poster up when I was in grade school."), kid("It fell down a lot. I always put it back.")],
    say: [["Grade school? Sit down.", [kid("See, this is why I didn't want to tell you.")]], ["That means a lot.", [kid("Okay, good. Can you still not tell the other guys?")]]] },
  { id: "music", place: "bus", title: "Old music",
    lines: [kid("What are you listening to? Is that from before they had videos?"), kid("I'm not making fun. My uncle likes this one.")],
    say: [["Your uncle has taste.", [kid("He also wears sandals with socks, so I don't know.")]], ["Give me the earbud back.", [see("He keeps it in for the whole song."), kid("All right, that part was good. Don't tell anybody.")]]] },
  { id: "teachme", place: "training", title: "Show me",
    lines: [kid("How do you know where to be before anything happens? I keep showing up after."), kid("I asked a coach and he said watch you.")],
    say: [["Come in early with me.", [kid("How early? Say a number I can live with.")]], ["It took me years.", [kid("I don't have years. They could cut me by spring.")]]] },
  { id: "jerseys", going: true, place: "locker", title: "Spare set",
    lines: [gear("I've ordered your size every summer for a long time now."), gear("Just tell me if I'm ordering it again. I hate sending things back.")],
    say: [["Order it.", [gear("Good. I already did, but it's nice to hear.")]], ["Ask me in June.", [gear("June's when the good thread runs out, but all right.")]]] },
  { id: "locker", place: "locker", title: "Same nail",
    lines: [gear("You've hung your things on that same bent nail since you got here."), gear("I could fix it. I've been scared to.")],
    say: [["Don't you dare.", [gear("That's what I figured. It stays ugly.")]], ["Go ahead, fix it.", [see("He looks at the nail for a long time, then leaves it alone."), gear("Maybe next year.")]]] },
  { id: "chart", place: "training", title: "Your file",
    lines: [doc("Your file's so thick now that I gave it its own drawer."), doc("The good news is I can read your knee like a weather report.")],
    say: [["What's the forecast?", [doc("Stiff in the mornings, and you pretending it isn't.")]], ["Burn the drawer.", [doc("I'd love to. Then who'd remind you about the ankle?")]]] },
  { id: "mornings", place: "training", title: "Getting up",
    lines: [rub("How long does it take you to get out of bed now? Tell me the truth."), rub("You used to hop on this table. Today you sort of negotiated with it.")],
    say: [["A while.", [rub("Thank you. We'll start with the hips, and you can complain.")]], ["Same as ever.", [rub("Uh huh. Then hop down when we're done, and I'll watch.")]]] },
  { id: "ice", place: "training", title: "Two bags",
    lines: [trainer("It used to be one bag of ice and you were gone."), trainer("Now you've got five, and a chair you call yours.")],
    say: [["It is my chair.", [trainer("I know it is. I put your name under it on Tuesday.")]], ["Am I slowing down?", [trainer("You're taking longer to thaw, yeah. If you mean something bigger, ask me when you're ready.")]]] },
  { id: "totals", place: "office", title: "Adding up",
    lines: [media("I'm adding up everything you've done, and the computer keeps freezing."), media("Do you remember your first game? I've only got the box score.")],
    say: [["Every second of it.", [media("Really? Slow down, I want to get this right.")]], ["Not one thing.", [media("That's sad. I'll tell you about it, then. You were nervous.")]]] },
  { id: "tape", place: "office", title: "Old tape",
    lines: [media("We found tape of you from your first year. Look how fast you move."), media("I mean, you're still fast. You're a different fast.")],
    say: [["Nice save.", [media("I've been practicing that one all morning.")]], ["Play it again.", [see("You watch a much younger man do something you wouldn't try now."), media("Who's gonna tell him, right?")]]] },
  { id: "gateman", going: true, place: "tunnel", title: "Longer than you",
    lines: [gate("I was on this gate before you came. I've seen a lot of last walks."), gate("Most of them don't know it's the last one. That's the part that gets me.")],
    say: [["Would you tell me?", [gate("No sir. But I'd shake your hand a little longer.")]], ["Not this one.", [gate("Good. Then get going, you're letting the cold in.")]]] },
  { id: "son", place: "tunnel", title: "Both of them",
    lines: [dad("I brought my boy. I was watching you before he was born."), dad("He thinks you're old. I told him to hush.")],
    say: [["He's not wrong.", [dad("Don't help him. He'll bring it up in the car.")]], ["Tell him I've got years.", [dad("I'll tell him. Make me look honest, would you?")]]] },
  { id: "lastbus", place: "bus", title: "Front row",
    lines: [driver("You moved up front. The old ones always drift up here."), driver("Back there they're loud. Up here you get to hear yourself think.")],
    say: [["I like the quiet now.", [driver("Then I won't talk. I'm gonna talk a little.")]], ["I'm just stretching out.", [driver("Sure you are. Put your feet up, I didn't see it.")]]] },
  { id: "letters", place: "home", title: "Grown-up mail",
    lines: [mail("Your mail changed. It used to be drawings, and now it's mostly thank-yous."), mail("This one's from somebody who says they started playing because of you.")],
    say: [["Let me see it.", [see("It's two pages, and you read both on the step."), mail("I'll wait. I've got a few minutes.")]], ["I'm not that old.", [mail("They're in college, friend. Do the math later.")]]] },
  { id: "resole", place: "home", title: "After this",
    lines: [shoe("So what do you do when you're done? Everybody fixes something."), shoe("I ask because I was a drummer for a long time.")],
    say: [["I haven't thought about it.", [shoe("Think about it some slow afternoon, before somebody else does.")]], ["Sleep for a year.", [shoe("That gets you through about a week. Then what? You'll be asking me for a job.")]]] },
  { id: "latetalk", going: true, place: "bus", title: "How long",
    lines: [cook("You're up late again. Is it the legs, or is it the big question?"), cook("I did thirty years on this stove and I still ask it.")],
    say: [["It's the big question.", [cook("Then don't answer it tonight. Nothing decided after midnight counts.")]], ["It's the legs.", [cook("Then sit, and put them up on the other chair. I won't tell.")]]] },
];

/** From thirty, or in the last season. */
export const LATE: Spare[] = list.map((x) => ({ ...x, late: true }));
