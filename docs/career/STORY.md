# Career mode — the story guide

For anyone writing a scene. The format is in `src/lib/career/story/types.ts` (read the comments), the engine is
`engine.ts`, and chapter one is the standard: `chapter-shared.ts`, `chapter-nfl.ts`, `chapter-nba.ts`. Read all three
chapters before writing. World chats put their scenes in their own folder (`<sport>/world/scenes*.ts`) and hand them
over as `WorldKit.scenes`. `story.test.ts` runs `check.ts` on every scene; it catches the mechanical mistakes, not the
dull ones.

## What makes a scene good here

1. **One specific thing.** A bag of frozen peas. A crooked nameplate. One shoe. The scene is about the object, the
   sentence or the small event, and the big feeling is left for the reader. If you could move it to another player's
   career without changing a word, it isn't finished.
2. **It could only happen now.** Conditions are how a scene earns its place. "He threw two picks and they lost" beats
   "he had a bad game". Aim for two or three conditions. Scenes with more conditions are picked first.
3. **People want something.** The coach wants to keep his job. The writer wants a real answer. Dad wants to throw away
   a folder. Nobody exists to praise him or explain the game.
4. **They're funny the way people are.** Dry, sideways, at a bad moment. Never a joke with a setup.
5. **It stops early.** End on the line that opens something, not on the one that sums it up. No lessons.
6. **Answers are things a person would say**, and they all cost or give something different. No good, neutral and
   evil. The "wrong" answer should be the one somebody would really pick. The game never tells him which was right.
7. **What he picks comes back.** Set a flag, and write the scene that remembers it later. A crooked plate in September
   is worth more in December.

## The hard rules

- **The story reacts.** It never decides a game, never says he played badly when he didn't, never hurts him. An injury
  scene needs an `injury` fact.
- Never state a result, stat, award or team that isn't in a token or a condition.
- No real players, coaches, media people or brands. Real schools and pro teams are fine.
- No lines from songs, films or books. No betting words. Nothing sexual. Swearing: mild and rare.
- Money is plain and unglamorous. He's a teenager for the first two stages: no drinking, no parties to look cool.
- No stock lines (the grind, prove them wrong, trust the process, next level). `check.ts` knows the common ones; you
  know the rest.
- Never reuse a line. Not across scenes, not across sports.
- A beat is at most 330 characters; most are under 160. A scene is 1 to 5 beats, then 2 to 4 answers of under 90
  characters. Texts are lower case and unpunctuated if that's how that person texts.
- No long dashes in dialogue.

## The cast

Names are made up per career (or come from the world for coaches, the general manager and the owner). Use tokens.

| Role | Who they are | How they talk |
| --- | --- | --- |
| `parent` | Mom or Dad. Practical, a worrier who hides it in chores. Counts things. Proud in ways that come out sideways | Full sentences. Texts without periods, one thought a message |
| `hsCoach` | Drives the bus, washes the towels. Has been waiting twenty years for a player like this and will never say so. "Next one" is his whole philosophy | Dry. Short. Asks questions he knows the answer to |
| `coach` | College, then pro. Charming in recruiting, busy after. Believes his own promises when he makes them | Warm in public, clipped in private |
| `posCoach` | The one who actually makes him better. Notices small things. Doesn't do speeches | Precise. Compliments sound like observations |
| `rival` | Same spot, same class. Funny, insecure, very good. The feud is mostly that nobody else understands it | Texts all lower case, no punctuation, "fr", "lmao" |
| `friend` | Grew up with him. Took a smaller path. The one who can say anything to him, until he can't | Loose, warm, hides worry in jokes |
| `teammate` | Whoever has the next locker. The locker room's mood in one person | Group-chat energy |
| `agent` | Good at the job, and always working. Every piece of advice is also good for the agent, usually honestly | Fast, first names, never says "no", says "let's think about it" |
| `writer` | Covers him for years. Fair to the honest, sharp with the slippery. Keeps notes. Her or his respect is earned once | Asks one good question. Writes better than the others talk |
| `voice` | National talk show. Picks a side early and enjoys being wrong as much as right | Big, certain, grudging when he turns out right about him |
| `mentor` | A veteran in his pro locker room, near the end. Generous and a little sad about it | Slow. Stories that turn out to be advice an hour later |
| `rookie` | Late in his career: the kid who had his poster up | Too many questions |
| `gm`, `owner` | Decide his money and his team | The manager: numbers, courteous. The owner: a fan with a checkbook |
| `anon` | Strangers on the feed | One post each. Funny, unfair, occasionally kind |

## Threads already running

Pick these up. Flags and what they mean:

| Flag | Set when | Pay it off |
| --- | --- | --- |
| `letters` = opened / kept | He opened a recruiting letter, or didn't | The high school coach still has the drawer |
| `coach.called` | The coach told him somebody once called for him | He makes the call for a younger player one day |
| `wants.it` = true / "unsure" | He answered his parent | "It will in about February" |
| `rival.met` = respect / friend / cold | First texts | Everything between them |
| `speech.twice` | The same college coach told both of them they were the first call | Trust in recruiters, a joke between rivals for years |
| `writer.trust`, `writer.ask-later` | How the first interview went | She asks again when he's bad, when he's great, when he retires |
| `folder` | The loan forms in the closet | When he's drafted. When he buys them something |
| `friend.path` = small | The friend took the small school | The friend stops playing. The friend coaches. The friend comes to a game |
| `said.no-backup` | He said it at signing day | The day he's a backup |
| `next.one` | What the coach always told him | Any bad day, much later |
| `grass`, `half.net` | He kept a piece of his last home field or net | A jar on a shelf, years on |
| `arrived`, `wants.plate`, `kept.tape` (football) | The tape on the locker | Tape again in the pros. The last day |
| `knows.benny` (basketball) | The walk-on who's always first in | Benny is on the staff one day |
| `voice.doubt` | The talk show picked the rival | The apology he said he'd be owed |

Add your own to your handoff file so the other chats can use them.

## Coverage to aim for

World chats write the college and pro scenes for their sport, about 150. A useful spread:

- **Winning and losing the job** (depth, starter, benched, a transfer who plays his spot): 15
- **Coaching storylines** (hot seat, fired, left, the new one, a broken promise, a scheme that doesn't fit): 20
- **Recruiting, the portal, stay or go:** 12
- **Games** (after a great one, an awful one, a close one, a rivalry, a big stat for each position): 35
- **The season's shape** (a losing streak, clinching, a title, a season that ends early): 15
- **Injury and coming back:** 8
- **Before the draft and draft night** (interviews, the agent, the slide, the call, not being called): 15
- **Rookie year, money, a trade, free agency, being cut:** 20
- **Late career** (the body, the rookie, the last season, the last game): 10

The main chat writes the shared ones: family, the rival, the friend, the writer, the show, sponsors and fame,
retirement and the Hall of Fame.

## Conditions, quickly

`{ fact: "starter", within: 3 }` happened in the last three steps · `{ noFact: "commit" }` · `{ count: "game.win",
gte: 3, season: true }` · `{ last: "ptd", gte: 4 }` his last game · `{ last: "margin", lte: -14 }` · `{ flag: "folder" }` ·
`{ rel: "coach", lte: -20 }` · `{ persona: "me", gte: 40 }` · `{ me: "wear", gte: 60 }` · `{ label: "steal" }` ·
`{ pos: ["QB"] }` · `{ origin: ["coachkid"] }` · `{ after: "nba.college.arrive", gap: 4, choice: "benny" }` ·
`{ any: [ … ] }`.

A step is one game or one move of the calendar. `rank: 3` is for the main line only; 2 for things that belong right
now; leave it out otherwise. Scenes play once in a career unless `again` says after how many steps they may return;
only feed posts and headlines should.

If a token can't be filled, the scene quietly doesn't play. If a line mentions the last game (`{opp}`, `{score}`,
`{s:pts}`), the scene needs a `last` condition.
