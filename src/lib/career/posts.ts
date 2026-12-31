/**
 * Career · what gets written about what he just did, off his own numbers (the story's own fan posts ask for a grade a simmed game almost never
 * reaches: in 338 pro football games there wasn't one). And when he is hurt or traded, two or three people who know him write.
 * From his fourth pro season on his agent and his parent write too, where the story had all but stopped letting them: after a
 * season, after an honor, when he is hurt.
 * New look only; nothing when the story is off. At most two a week, and no sentence twice in a season. It changes nothing but the phone.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerSave, Fact, GameResult } from "./contract";
import { castOf, fill } from "./story/engine";
import type { Played, Role, StoryNow } from "./story/types";

export type Night = "big" | "quiet" | "winner" | "first";

/** What kind of night it was, the biggest first. `first`: it is the first time he has ever done it. */
export function nightOf(sport: "nba" | "nfl", pos: string, r: Pick<GameResult, "stats" | "won" | "moments">, neverYet: boolean): Night | null {
  const n = (k: string) => r.stats[k] ?? 0;
  if (sport === "nba") {
    if (neverYet && n("pts") >= 20) return "first";
    if (r.won && r.moments.some((m) => m.k === "clutch" && !m.text.startsWith("Tied"))) return "winner";
    if (n("pts") >= 25 || (n("pts") >= 15 && (n("reb") >= 10 || n("ast") >= 10))) return "big";
    return !r.won && n("min") >= 18 && n("pts") <= 6 ? "quiet" : null;
  }
  const tds = n("ptd") + n("rtd") + n("rectd") + n("dtd");
  if (neverYet && tds > 0) return "first";
  if (r.won && r.moments.some((m) => /touchdown (late in the fourth|with 0:)/.test(m.text))) return "winner";
  const big =
    pos === "QB" ? n("pyd") >= 275 || n("ptd") >= 3 : pos === "RB" ? n("ryd") >= 100 || n("rtd") >= 2 : pos === "WR" || pos === "TE" ? n("recyd") >= 90 || n("rectd") >= 2 : n("sack") >= 2 || n("dint") >= 1 || n("tkl") >= 10;
  if (big) return "big";
  // (A night he sat is not a quiet one.)
  const quiet = pos === "QB" ? n("pyd") < 180 && !n("ptd") : pos === "RB" ? n("ryd") + n("recyd") < 40 : pos === "WR" || pos === "TE" ? n("recyd") < 30 && !n("rectd") : n("tkl") <= 2 && !n("sack") && !n("dint");
  return !r.won && n("snaps") >= 15 && quiet ? "quiet" : null;
}

export const FEED: Record<"nba" | "nfl", Record<Night, readonly string[]>> = {
  nfl: {
    big: [
      "{last} was everywhere tonight. I looked down to get my drink and missed something, twice",
      "somebody on {theopp} has to cover number {num}. anybody. i'm asking nicely",
      "My dad doesn't like anybody, and he just said \"that kid can play.\" I'm writing down the date",
      "I came to watch the other guy. I'm leaving talking about {last}",
      "{last} had a night. Like a real one. Somebody save that film",
      "i yelled so loud my own dog left the room",
    ],
    quiet: [
      "Rough one. {last} was out there, I think? I saw the jersey a couple times",
      "not {last}'s night. not really anybody's, but still",
      "Did somebody forget to tell {last} the game was today?",
      "I'm not mad. I'm just gonna go sit in my car for a while",
      "you could tell {last} wanted one to go right. it just never did",
      "Shake it off, {first}. We've all had a bad day at work. Mine just isn't on TV",
    ],
    winner: [
      "{last} WON IT. i need to sit down. i am sitting down. i need to sit down more",
      "I'd already started the car. Turned it right back off when {last} made that play",
      "Game on the line, they went to number {num}, and number {num} said sure, no problem",
      "my neighbors know {last}'s name now. they didn't ask to",
    ],
    first: [
      "FIRST ONE. Somebody get that ball and don't let {first} lose it",
      "remember where you were for {last}'s first touchdown. i was in the bathroom. don't be like me",
    ],
  },
  nba: {
    big: [
      "{last} couldn't miss tonight. i kept waiting for one to rim out",
      "somebody on {theopp} has to guard number {num}. anybody. i'm asking nicely",
      "My dad doesn't like anybody, and he just said \"that kid can hoop.\" I'm writing down the date",
      "I came to watch the other guy. I'm leaving talking about {last}",
      "{last} had a night. Like a real one. Somebody save that tape",
      "i stood up so many times i got my steps in",
    ],
    quiet: [
      "Quiet night for {last}. Real quiet. Library quiet",
      "not {last}'s night. not really anybody's, but still",
      "that rim owes {first} an apology",
      "I'm not mad. I'm just gonna go sit in my car for a while",
      "you could tell {last} wanted one to drop. it just never did",
      "Shake it off, {first}. We've all had a bad day at work. Mine just isn't on TV",
    ],
    winner: [
      "{last} FOR THE LEAD. i need to sit down. i am sitting down. i need to sit down more",
      "I'd already started the car. Turned it right back off when {last} hit that shot",
      "Everybody in the building knew who was taking it, and {last} made it anyway",
      "my neighbors know {last}'s name now. they didn't ask to",
    ],
    first: [
      "First twenty-point night for {last}. Somebody keep that box score",
      "i was there for {first}'s first twenty. i'm gonna be so annoying about this",
    ],
  },
};

type Who = Extract<Role, "parent" | "friend" | "teammate" | "agent">;
/** (The parent is Mom or Dad: nothing here says which.) */
export const PEOPLE: Record<"injury" | "trade", Record<Who, readonly string[]>> = {
  injury: {
    parent: [
      "Hey. I heard. You don't have to be tough on the phone with me, okay? How bad is it?", "Call me when they're done poking at you. I don't care what time it is. Have you eaten?",
      "I know that voice. You used it when you were six and swore your arm was fine. Is it fine?",
      "I've got a bag packed. Say the word and I'm there. Say don't, and I'll pretend it isn't packed.",
      "Do what the trainers tell you. All of it. Not just the half that's fun.",
      "Hey. I'm not gonna ask a bunch of questions. I've got three, and then I'm done.",
      "Are you icing it or are you sitting there saying you're icing it?",
    ],
    agent: [
      "Don't read anything tonight. I'll read it. Your job is ice and sleep, mine is everybody else.",
      "Hey, I talked to the team. Nobody's in a panic, so don't you start one.",
      "How're you doing? And I mean you, I've already heard about the injury from six people.",
      "Let people ask about you this week. You don't owe anybody a date for when you're back.",
      "I know you hate sitting. Sit anyway, okay? I'll handle the calls.",
      "Text me when you've seen the doctor again. Good news or bad, I want it from you.",
    ],
    friend: [
      "ok i just heard. are you ok?? what did they say?? actually don't tell me if it popped", "i'm coming over with food and the worst movie i can find. you're hurt, you don't get a vote",
      "yo i saw it. i'm not gonna be weird about it. ok i'm a little weird about it",
      "do you need a ride anywhere?? i can drive. i mean i can mostly drive",
      "so you're stuck on the couch now right. i'm bringing the game, you're gonna lose",
      "my whole family's asking about you. i told them you're fine. please be fine",
      "you don't have to answer this. just send a thumb so i know you're alive",
      "ok what do you want to eat. don't say nothing, i'm already in line",
    ],
    teammate: [
      "Don't worry about us. Get it right, we'll hold your spot.", "Your stuff's still in your locker. I only took one thing. Get better and find out what.",
      "Man, it got real quiet when you went down. How's it feeling?",
      "I'm not gonna say you'll be back quick. I hate when people say that. Just call if you're bored.",
      "We've got your spot. Well, I've got your parking spot. Somebody had to.",
      "Coach asked about you twice today. Thought you'd wanna know.",
      "I've been where you are. The first week's the worst part, I promise.",
      "Come by when you can, even if you're just sitting there yelling at us.",
    ],
  },
  trade: {
    parent: [
      "I just saw it on TV. Are you okay? Where are you sleeping tonight?", "New town, new people. You've started over before and you were fine. Call me when you land.",
      "Are they being nice to you out there? Tell me the truth.",
      "Send me the new address. I've already got a box of things you're gonna say you don't need.",
      "I had to find that city on a map. It's farther than I'd like, I'll just say that.",
      "Well, I guess we like new colors now. Which shirt do I get?",
      "You don't have to love it today. Unpack one bag and eat a real dinner.",
      "Call me tonight. Even if it's late. Especially if it's late.",
    ],
    friend: [
      "TRADED?? ok i looked it up. they have good tacos there. you're gonna be fine", "so do i have to buy a new shirt now or can i just cross out the old name",
      "wait you're MOVING moving?? who's gonna eat all my food now",
      "ok i already found flights. they're bad. i'm coming anyway",
      "did they even ask you?? that's so weird. anyway your new city looks nice",
      "i'm not learning a new team. i'm learning a new team. ugh fine",
      "send pics of the apartment so i know which floor i'm sleeping on",
      "hey. new place is gonna be weird for a bit. call me when it is",
    ],
    teammate: [
      "Welcome. I'll show you where everything is. First thing, don't take the end locker.", "Heard you're coming. Bring your own towel. Trust me on that.",
      "Hey, saw the news. We've got a group chat, I'm adding you. Sorry in advance.",
      "You need somewhere to stay this week? I've got a couch and a loud dog.",
      "I played against you enough. Real glad I don't have to anymore.",
      "First practice, just be early. That's the whole secret around here.",
      "Anybody tell you about lunch yet? Stick with me, the line gets ugly.",
      "Your old guys talk about you like you're all right. Don't let us down, huh?",
    ],
    agent: [
      "Okay, it's done. I wanted you to hear it from me, but I guess the internet beat me.",
      "Take tonight. Tomorrow we'll figure out where you're sleeping and who's got your stuff.",
      "They asked for you by name. I wouldn't tell you that if it wasn't true.",
      "I know it stings. You can be mad with me for ten minutes, then pack.",
      "New people are gonna watch how you walk in. Walk in like you wanted to come.",
    ],
  },
};

/** For a man in his fourth pro season or later: a season has ended, or he has been given something. */
export const VETERAN: Record<"offseason" | "honor", Partial<Record<Who, readonly string[]>>> = {
  offseason: {
    parent: [
      "Another year done. Come home before your room turns all the way into my craft room.",
      "I still get nervous every single game. I thought that would wear off by now. It hasn't, so don't go thinking I'm used to you.",
      "So it's over. Are you sleeping? You look like you haven't since summer.",
      "I recorded every one. No, I'm not deleting them, don't start.",
      "Your room's ready whenever you want it. I moved exactly one thing.",
      "What do you want for dinner when you get here? Don't say anything's fine.",
    ],
    agent: [
      "Season's in the books. Take two weeks and don't answer anybody, me included. Okay, answer me.",
      "A shoe company asked what you're like away from the game. I said quiet. Please be quiet until Friday.",
      "I read every word they wrote about you this year so you don't have to. Some of it was even spelled right.",
      "Good year. Go somewhere with bad phone service, I'll act surprised.",
      "We'll talk business later. Right now go see the people who missed you.",
    ],
  },
  honor: {
    agent: [
      "My phone's been going since this morning. Enjoy it for one whole day before I ruin it with business.",
      "Okay, I yelled a little. In my car. You didn't hear about it from me.",
      "Call your people before the interviews start. The rest can wait, including me.",
      "You did that. I'm just the one who answers the phone about it.",
      "Don't post anything yet. Be happy first, we'll be clever tomorrow.",
      "I've had people calling all morning. I told them you're asleep. Are you asleep?",
      "Remember when nobody would call me back? Yeah, they're calling back.",
    ],
  },
};

export interface PostsKept {
  season: number;
  /** Sentences already used this season. */
  said: string[];
  /** What the people who know him have written, kept from season to season: no line again until all of theirs have been used. */
  people?: string[];
  week: string;
  n: number;
  /** He has done his first (a touchdown, a twenty-point night), or the career was already under way when this began. */
  firsted?: boolean;
}

/** The week a game belongs to: "Week 3" as it is; a date by the seven days it falls in. */
export function weekOf(when: string): string {
  const d = /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(when);
  if (!d) return when;
  const m = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(d[1]!) / 3;
  return `d${Math.floor((m * 31 + Number(d[2])) / 7)}`;
}

/**
 * After a game or a move of the calendar: `after` with whatever got written, or `after` itself. `facts` are the ones this step filed.
 */
export function posted(before: CareerSave, after: CareerSave, now: StoryNow, facts: readonly Fact[], game?: GameResult): CareerSave {
  if (!arcadeOn() || after.storyMode === "off") return after;
  const sport = after.sport === "nba" ? "nba" : "nfl";
  const st = after.story;
  const was = st.posts;
  const played = before.facts.some((f) => f.k === "game.win" || f.k === "game.loss");
  const kept: PostsKept = was && was.season === now.season ? { ...was, said: [...was.said] } : { season: now.season, said: [], week: "", n: 0, ...(was?.firsted || (!was && played) ? { firsted: true } : {}) };
  let people = [...(was?.people ?? [])];
  const week = weekOf(now.when);
  if (kept.week !== week) ((kept.week = week), (kept.n = 0));
  const rng = makeRng(mixSeed(after.seed, `post${st.step}`));
  const at = { ...now, ...(game ? { last: { stats: game.stats, grade: game.grade, won: game.won, score: game.score, opp: after.story.last?.foe ?? "" } } : {}) };
  const fresh = (lines: readonly string[]) => rng.shuffle(lines.filter((t) => !kept.said.includes(t)));
  const out: Played[] = [];

  // Hurt or traded: the people who know him. (Draft night's own trade is not him being sent away.)
  const hurt = facts.some((f) => f.k === "injury");
  const sent = facts.some((f) => f.k === "trade") && !facts.some((f) => f.k === "draft.pick") && now.stage === "pro";
  const cause = sent ? "trade" : hurt ? "injury" : null;
  const drafted = before.facts.find((f) => f.k === "draft.pick" || f.k === "draft.undrafted");
  const veteran = now.stage === "pro" && !!drafted && now.season - drafted.s >= 3;
  const honored = veteran && facts.some((f) => ["mvp", "allstar", "allpro", "award", "title"].includes(f.k));
  const ended = veteran && facts.some((f) => f.k === "season.over");
  /** One of them writes a line of theirs he hasn't had; when they have used all of theirs, round again. */
  const write = (who: Who, lines: readonly string[], id: string, name: string): boolean => {
    let open = lines.filter((t) => !people.includes(t));
    if (!open.length) ((people = people.filter((t) => !lines.includes(t))), (open = [...lines]));
    const line = fresh(open)[0];
    const t = line && fill(line, after, at);
    if (!line || !t) return false;
    kept.said.push(line);
    people.push(line);
    out.push({ id, kind: "text", from: who, name, at: st.step, when: now.when, beats: [{ who, name, t }], read: true });
    return true;
  };
  if (cause && kept.n < 2) {
    const cast = castOf(st, now);
    const many = 2 + (rng.next() < 0.5 ? 1 : 0);
    let got = 0;
    for (const who of rng.shuffle<Who>(["parent", "friend", "teammate", ...(veteran ? (["agent"] as const) : [])])) {
      // (Only a Mom or a Dad remembers him at six: anyone else who brought him up keeps to the other lines.)
      const lines = who === "parent" && !/^(Mom|Dad)$/.test(cast.parent) ? PEOPLE[cause][who].filter((t) => !t.includes("when you were six")) : PEOPLE[cause][who];
      if (got >= many || !cast[who] || !lines.length) continue;
      if (write(who, lines, `post.${cause}.${who}`, cast[who])) got++;
    }
    if (got) kept.n++;
  } else if ((honored || ended) && kept.n < 2) {
    const cast = castOf(st, now);
    const of = honored ? "honor" : "offseason";
    // (Whoever has more left to say goes first, so both are heard and nothing comes round early.)
    const left = (w: Who) => (VETERAN[of][w] ?? []).filter((t) => !people.includes(t)).length;
    for (const who of rng.shuffle<Who>(["parent", "agent"]).sort((x, y) => left(y) - left(x))) {
      const lines = VETERAN[of][who];
      if (!lines?.length || !cast[who]) continue;
      if (write(who, lines, `post.${of}.${who}`, cast[who])) {
        kept.n++;
        break;
      }
    }
  }
  if (people.length) kept.people = people;

  // The night itself: fans, unless the story already had them talking after this one.
  const told = st.queue.some((q) => q.kind === "feed" && q.at === st.step) || st.log.some((q) => q.kind === "feed" && q.at === st.step);
  if (game) {
    const night = nightOf(sport, after.player.pos, game, !kept.firsted);
    if (night === "first") kept.firsted = true;
    if (night && !told && kept.n < 2 && after.storyMode !== "light") {
      const beats: Played["beats"] = [];
      for (const line of fresh(FEED[sport][night])) {
        if (beats.length >= 2) break;
        const t = fill(line, after, at);
        if (!t) continue;
        kept.said.push(line);
        beats.push({ who: "anon", name: "", t });
      }
      if (beats.length) {
        out.push({ id: `post.${night}`, kind: "feed", from: "anon", name: "", at: st.step, when: now.when, beats, read: true });
        kept.n++;
      }
    }
  }
  return { ...after, story: { ...st, posts: kept, ...(out.length ? { log: [...st.log, ...out].slice(-160) } : {}) } };
}
