/**
 * What is said and what goes up on the boards after a kick, a return, a blocked kick and a touchdown dance. Words only; nothing is decided here.
 * Written by STORY-VOICE.md: the way a person in the booth would say it. A line is never said twice in one game: when a kind runs out, it is quiet.
 * A line has to be right for either team, so none says "we" or "they" for the kicking side.
 */
import type { Kick } from "@/lib/career/nfl/engine/kicks";

/** Off until the words have been seen on screen. */
export const KICK_TALK = { on: false };

export type Moment =
  | "fg.good" | "fg.long" | "fg.tie" | "fg.win" | "fg.short" | "fg.wide" | "fg.block"
  | "xp.good" | "xp.miss" | "xp.block"
  | "punt.pin" | "punt.tb" | "punt.fair" | "punt.block"
  | "ret.none" | "ret.short" | "ret.big" | "ret.td"
  | "ko.tb" | "ko.out" | "onside.got" | "onside.lost"
  | "td.dance";

export const BOARD: Record<Moment, readonly string[]> = {
  "fg.good": ["IT'S GOOD", "THREE POINTS"],
  "fg.long": ["FROM DOWNTOWN", "WHAT A LEG"],
  "fg.tie": ["ALL TIED UP", "TIE GAME"],
  "fg.win": ["FOR THE LEAD", "CALL HIM ICE"],
  "fg.short": ["SHORT", "NOT ENOUGH"],
  "fg.wide": ["NO GOOD", "WIDE"],
  "fg.block": ["BLOCKED!", "GOT A HAND ON IT"],
  "xp.good": ["EXTRA POINT", "IT'S UP, IT'S GOOD"],
  "xp.miss": ["NO GOOD", "MISSED IT"],
  "xp.block": ["BLOCKED!", "SWATTED"],
  "punt.pin": ["PINNED DEEP", "BACKED UP"],
  "punt.tb": ["TOUCHBACK", "INTO THE END ZONE"],
  "punt.fair": ["FAIR CATCH", "NO RETURN"],
  "punt.block": ["PUNT BLOCKED!", "BLOCKED!"],
  "ret.none": ["STOPPED COLD", "NOWHERE TO GO"],
  "ret.short": ["BROUGHT OUT", "RETURN"],
  "ret.big": ["BIG RETURN", "HE'S LOOSE"],
  "ret.td": ["ALL THE WAY", "TAKE IT TO THE HOUSE"],
  "ko.tb": ["TOUCHBACK", "OUT OF REACH"],
  "ko.out": ["OUT OF BOUNDS", "FREE YARDS"],
  "onside.got": ["THEY GOT IT BACK!", "ONSIDE RECOVERED"],
  "onside.lost": ["NO SURPRISE", "SMOTHERED"],
  "td.dance": ["GET UP", "DANCE TIME", "CELEBRATE"],
};

export const SAY: Record<Moment, readonly string[]> = {
  "fg.good": [
    "Yeah, that one's through, and he didn't leave any doubt.",
    "Right down the middle. You'll take that every time.",
    "Good snap, good hold, and he just knocks it through.",
    "Okay, that's three more on the board.",
    "He barely even watched it. He knew.",
    "Nice and easy. That's what they pay him for.",
  ],
  "fg.long": [
    "Are you kidding me? That had another five yards on it.",
    "That is a long, long way, and he got every bit of it.",
    "I didn't think he had that in him. Wow.",
    "Look, not many guys can even reach from there.",
  ],
  "fg.tie": [
    "And we're all square again. Nobody go anywhere.",
    "He ties it up! Man, this one's not over.",
    "Cool as you like. It's a brand new game.",
  ],
  "fg.win": [
    "He puts them in front, and listen to this place!",
    "That's the lead, with hardly any time left. Unbelievable.",
    "I mean, you dream about a kick like that.",
  ],
  "fg.short": [
    "Oh, he didn't get all of it. That's coming up short.",
    "He needed a few more yards there, and he knows it.",
    "Nope. The leg just wasn't there from that far out.",
  ],
  "fg.wide": [
    "Oh no, that one's sailing wide. He's going to want it back.",
    "He pulled it. You could tell as soon as it left his foot.",
    "That's a miss, and man, those points were right there.",
    "Not even close, and he's shaking his head.",
  ],
  "fg.block": [
    "Blocked! Somebody got right through the middle!",
    "He got a hand on it! That kick never had a chance.",
    "Hold on, it's knocked down. Where'd that guy come from?",
  ],
  "xp.good": [
    "Extra point's good, no trouble at all.",
    "And he tacks on the extra one.",
    "Through it goes. On to the kickoff.",
    "Nothing to it.",
    "That's good too.",
    "He puts it right between them.",
  ],
  "xp.miss": [
    "Wait, he missed the extra point? You don't see that much.",
    "Oh, that's a gimme, and it got away from him.",
    "He's going to hear about that one on the sideline.",
  ],
  "xp.block": [
    "They blocked the extra point! That could matter later.",
    "Swatted right back. Nothing comes easy today.",
  ],
  "punt.pin": [
    "That is a beautiful punt. They're stuck way back there.",
    "He dropped it right where he wanted it, didn't he?",
    "Long way to go from here. A really long way.",
    "You can't place it much better than that.",
  ],
  "punt.tb": [
    "Ah, he put a little too much on it. That's a touchback.",
    "Into the end zone, so they'll bring it out to the twenty.",
    "He was trying to pin them and it just kept rolling.",
  ],
  "punt.fair": [
    "He waves for it, and that's probably smart.",
    "Fair catch. No room to do anything with that one.",
    "Good hang time, and the coverage was already there.",
    "He just puts his hand up and takes it.",
  ],
  "punt.block": [
    "The punt's blocked! Oh, that changes everything!",
    "He never got it off. They came straight through.",
  ],
  "ret.none": [
    "Nothing doing. They were on him the second he caught it.",
    "He tried, but there just wasn't anywhere to go.",
    "Great coverage. He's down right where he got it.",
    "Somebody was waiting for him.",
  ],
  "ret.short": [
    "He gets a few out of it before they wrap him up.",
    "Decent little return, nothing wild.",
    "He brings it out and takes the hit.",
    "That's about all the blocking gave him.",
    "Solid. He held on to it, and that's the main thing.",
  ],
  "ret.big": [
    "He found a crease and look at him go!",
    "Oh, he's got blockers, he's got room, that's a big one!",
    "One missed tackle and he's off. What a return.",
    "That flips the whole field right there.",
  ],
  "ret.td": [
    "Nobody's catching him! He's taking it all the way!",
    "Goodbye! Start to finish, nobody laid a hand on him.",
    "I can't believe it. He ran it all the way back!",
  ],
  "ko.tb": [
    "He booms it out of there. No return on that one.",
    "Deep in the end zone, and he'll just take the knee.",
    "Big leg. They'll start at the usual spot.",
    "That one's gone. Nothing to see.",
    "He didn't even think about bringing it out.",
  ],
  "ko.out": [
    "Uh oh, that's out of bounds. That's free field position.",
    "He hooked it, and the coach isn't happy.",
  ],
  "onside.got": [
    "They got it! They actually got it back!",
    "Look at that bounce! The kicking team comes up with it.",
  ],
  "onside.lost": [
    "Everybody knew it was coming, and he just falls on it.",
    "No luck on the onside. The hands team did its job.",
  ],
  "td.dance": [
    "Oh, here we go. He's been saving that one.",
    "Look at him. He's having the time of his life.",
    "Let him have it. He earned that.",
    "I've got to say, the footwork's pretty good.",
    "His teammates want in on it now.",
    "Okay, okay, that's enough, get back to the sideline.",
  ],
};

/** Which of them a watched kick was. */
export function momentOf(k: Kick): Moment {
  const blocked = /block/i.test(k.text);
  if (k.kind === "fg") return blocked ? "fg.block" : !k.good ? (k.far >= 55 ? "fg.short" : "fg.wide") : k.forWhat === "tie" ? "fg.tie" : k.forWhat === "win" ? "fg.win" : k.far >= 50 ? "fg.long" : "fg.good";
  if (k.kind === "xp") return blocked ? "xp.block" : k.good ? "xp.good" : "xp.miss";
  if (k.kind === "punt") {
    if (blocked) return "punt.block";
    if (k.touchback) return "punt.tb";
    const back = k.back ?? 0;
    if (back >= 20) return "ret.big";
    // (Where it was let go or brought to: inside their twenty.)
    if (100 - (k.yl + k.far) + back <= 20) return "punt.pin";
    return k.back === null ? "punt.fair" : back > 0 ? "ret.short" : "ret.none";
  }
  if (k.onside) return k.onside === "got" ? "onside.got" : "onside.lost";
  if (k.td) return "ret.td";
  if (k.touchback) return "ko.tb";
  if (k.back === null) return "ko.out";
  return k.back >= 30 ? "ret.big" : k.back >= 8 ? "ret.short" : "ret.none";
}

export interface Words {
  board: string;
  /** Nothing once every line of this kind has been said. */
  line: string | null;
}

/** One game's talk. `seed` sets where each list starts, so two games don't open with the same line. */
export function kickTalk(seed = 0) {
  const said = new Map<Moment, number>();
  return (m: Moment): Words => {
    const n = said.get(m) ?? 0, at = Math.abs(Math.floor(seed)) + n;
    said.set(m, n + 1);
    return { board: BOARD[m][at % BOARD[m].length]!, line: n < SAY[m].length ? SAY[m][at % SAY[m].length]! : null };
  };
}
