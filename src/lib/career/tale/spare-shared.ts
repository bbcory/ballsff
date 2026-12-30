/** Career story · the spares both sports have (spare.ts): ten people he would only meet once. Nothing here names a sport, a play or a number. Pure. */
import type { TaleLine } from "./types";
import type { Spare } from "./spare";

const by = (who: string) => (t: string): TaleLine => ({ who, t });
const see = by("narrator");
const mail = by("The mail carrier"), glass = by("A window cleaner"), guard = by("The night guard"), wash = by("Woman at the laundry"), tooth = by("The dentist");
const bread = by("The baker"), kid = by("A delivery kid"), intern = by("The intern"), cab = by("A cab driver"), nails = by("Man at the hardware store");

export const SHARED: Spare[] = [
  { id: "mail", place: "home", title: "Too much mail",
    lines: [mail("Are you the one getting all these? My bag's been heavy since spring."), mail("One of them's just a drawing of you. Your ears came out real big.")],
    say: [["Can I see it?", [mail("It's on top. I looked at it the whole way up your street.")]], ["Sorry about your back.", [mail("Don't be. It's the best thing I carry, everybody else gets bills.")]]] },
  { id: "window", place: "office", title: "Outside the glass",
    lines: [see("A man on a rope knocks on the window of the meeting room."), glass("Hey, I can hear your meeting out here. Is it always this long?")],
    say: [["Longer on Mondays.", [glass("Man, I thought my job was bad. At least I get a breeze.")]], ["What did you hear?", [glass("Something about effort, four different times. I was counting.")]]] },
  { id: "guard", place: "tunnel", title: "Locking up",
    lines: [guard("You're the last one again. I can't lock up till you're gone."), guard("It's fine, I brought soup. I just want to know if I should open it.")],
    say: [["Open it, I'll be a while.", [guard("I knew it. I'll save you the crackers.")]], ["I'm leaving now.", [guard("You said that last time, and then you stretched for an hour.")]]] },
  { id: "laundry", place: "home", title: "One sock",
    lines: [wash("You left a sock in machine four. I've had it a week."), wash("I washed it again, so don't argue with me about whose it is.")],
    say: [["That's mine, thank you.", [wash("Good. You ballplayers think socks just walk home.")]], ["I've never seen that sock.", [see("She holds it up. It has your number inside, in marker."), wash("Uh huh. That'll be a thank you.")]]] },
  { id: "dentist", place: "training", title: "Open wide",
    lines: [tooth("Open. I watched your last game with my whole family."), tooth("My husband wants to know why you didn't go left. Don't try to answer yet.")],
    say: [["Aaah.", [tooth("That's what I told him. You had your reasons.")]], ["Tell him to come try it.", [see("It comes out as mostly vowels."), tooth("I'll tell him you said he's right.")]]] },
  { id: "bakery", place: "home", title: "The cake",
    lines: [bread("Somebody ordered a cake with your face on it. Do you want to look?"), bread("I need to know if the nose is okay before I put it in the box.")],
    say: [["The nose is perfect.", [bread("Don't just say that. I've done it three times.")]], ["Who ordered it?", [bread("A very small man for his own birthday. He's eighty-one.")]]] },
  { id: "delivery", place: "home", title: "Extra napkins",
    lines: [kid("Delivery for, um... wait. Is this really your house?"), kid("I put extra napkins in. I didn't know what else you give somebody.")],
    say: [["Napkins are great.", [kid("Really? I'm telling my boss you said that.")]], ["Do you want a picture?", [kid("Yes. Can you hold the napkins in it?")]]] },
  { id: "intern", place: "locker", title: "First week",
    lines: [intern("I'm new. They told me to go find the left-handed towels."), intern("I've been looking for two days, and I don't want to ask them again.")],
    say: [["There aren't any.", [see("He thinks about it for a long time."), intern("Oh. Is the bucket of steam fake too?")]], ["Third shelf. Keep looking.", [intern("Thank you. You're the only one who's helped me.")]]] },
  { id: "cab", place: "bus", title: "The long way",
    lines: [cab("I know you. Don't tell me, you sell insurance."), cab("No, wait, you're on TV. I yelled at you in December.")],
    say: [["What did you yell?", [cab("Nothing I'd say with you sitting back there. You've got a nice face in person.")]], ["I sell insurance.", [cab("I knew it! Okay, so let me ask you about my roof.")]]] },
  { id: "hardware", place: "home", title: "Aisle nine",
    lines: [nails("You're holding the wrong screws. Those'll pull right out of the wall."), nails("What are you hanging? If it's your own picture, I'm not judging.")],
    say: [["A shelf.", [nails("Good man. Take these, and find the stud first.")]], ["It's my own picture.", [nails("Well, then you really don't want it falling.")]]] },
];
