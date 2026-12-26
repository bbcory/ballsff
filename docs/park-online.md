# Park online: several phones in one game

Written Dec 25, 2026 by the Park online chat, before building. Code goes in `src/lib/park/net/`. Today's two-phone play
(`rebuild/nba/play/net.ts`, `gameday/live.tsx`) is not touched.

## The decision in short
- **One phone runs the game** (the host). The others draw a copy and send their thumbs. That is how today's matches work, and it is
  the only way that works on phones that don't do arithmetic identically.
- **Everybody is in line to be host.** The order is fixed when the game starts. If the host goes quiet for 2.5 seconds the next phone
  in line takes over from the last saved moment. The game stands still for about 3 to 4 seconds, then goes on. The score is never lost.
- **A missing player is played by the computer** after 2 seconds of silence, and gets his man back the moment his phone is heard again.
- **Messages go through the service the app already uses** (Supabase broadcast), arranged so six phones cost about three times what
  two cost today, not nine times.
- **Nothing new is bought.** Two better ways that cost money or need new hosting are written down below, not used.
- **A cheating host is limited, not stopped.** So Park pays looks only and nothing rated rides on it until the game runs on a server.

## Four ways it could work

| | How | Good | Bad | Verdict |
|---|---|---|---|---|
| A | One phone hosts, the next in line takes over. Messages over Supabase broadcast | Today's proven method. No new service. Works with phones that calculate differently | The host has no delay and could cheat. Every message is paid per listener | **Picked** |
| B | Every phone runs the whole game and they only swap button presses | Tiny messages, no host | iPhones and Androids don't agree on the last digit of a sine or a square root (our own `net.ts` says so), and the game uses them on every step. One wrong digit and the screens drift apart for good. One slow phone also holds everyone up | Rejected |
| C | The game runs on a server (a Cloudflare "Durable Object"); phones only draw and press | No host to leave or cheat. Cheapest per message at scale | Needs Cloudflare's paid plan (from $5 a month) and a kind of hosting the app doesn't have set up; unknown whether Lovable's publishing allows it | **Written down, not used.** The right home for ranked 3 on 3 later |
| D | Phones talk to each other directly (WebRTC); Supabase only introduces them | No cost per message, less delay | About 1 pair in 10 can't connect directly (mobile networks) and needs a relay service that costs money, or falls back to A. Much harder to get right on iPhones | Later, as a speed-up under A. The link is built so the wire can be swapped |

## The numbers

**How Supabase counts** (their documentation, read Dec 25, 2026): a broadcast is 1 message for the sender plus 1 for every phone
listening on that channel. So a message to a channel with six phones on it counts 6. The limit per second counts the same way and is for
the whole app at once, chat and live scores included.

| Plan | Messages a second, whole app | Included a month | Over that |
|---|---|---|---|
| Free | 100 | 2 million | stops (grace period) |
| Pro | 2,500 | 5 million | $2.50 per million |

**I don't know which of these the app's Lovable Cloud project has. Question for Cory, below.**

**What a game sends.** Measured on today's arcade match (`docs/online-lag.md`): the host about 9 pictures a second, the other phone about
2 messages of presses a second.

If all six phones sat on one channel, as the two do today: (9 + 5 × 2) messages × 6 listeners = **114 counted a second**. More than the
whole Free plan allows for one game.

So the presses get their own small channel per player, heard only by the host. Nobody else pays for them:

| Game | Pictures (host to all) | Presses (each player to the host) | Saves | Counted a second | A 7-minute game |
|---|---|---|---|---|---|
| Today, 2 phones | 9 × 2 = 18 | 2 × 2 = 4 | - | about 25 with heartbeats | about 10,000 |
| Park, 1 person against the computer | none: no network | | | 0 | 0 |
| Park, 3 friends against the computer | 9 × 3 = 27 | 2 others × 2 × 2 = 8 | 1 | **about 36** | **about 15,000** |
| Park, 6 phones, 3 on 3 | 9 × 6 = 54 | 5 others × 2 × 2 = 20 | 2 | **about 76** | **about 32,000** |

(First draft had the next in line listening to the presses too: 40 and 86. It doesn't need to; it starts listening when it takes over.)

No separate "I'm here" or "got it" messages: both ride on the pictures and the presses.

**What that means.**

| | Free | Pro |
|---|---|---|
| Six-phone games at the same moment (if the app used realtime for nothing else) | 1 | about 32 |
| Three-friend squad games at the same moment | 2 | about 69 |
| Six-phone games a month inside the plan | about 60 | about 155 |
| Squad games a month inside the plan | about 130 | about 330 |
| Each six-phone game after that | not possible | about 8 cents |
| Each squad game after that | not possible | about 4 cents |

In plain words: on Pro, 1,000 six-phone games a day would cost about $80 a day in messages. That is fine for an admin-only trial and for
friends' squads, and too dear for a busy public park. When Park opens to everybody, way C (about a hundredth of a cent a game) or D is
the answer; A gets us playing now with nothing new.

**Size, measured on today's game** (whole games, c704ebf7): a picture is 540 bytes on average (615 in the arcade game, never over
1,200) for ten players, 8.6 a second. The whole game written out as text is 15,000 to 19,000 characters, so a full save fits in one
message with room to spare (limit 256 KB). The game itself takes about a hundredth of a millisecond a step, so saving and loading cost
nothing that shows. Data out: about 11 MB for a six-phone game, about the same as two minutes of video.

**Speed kept inside the phone's own limit:** each phone sends at most 10 messages a second, as today.

## How it works

**Seats.** A game has up to six seats, 0 to 5: seats 0 to 2 are one team, 3 to 5 the other (against the computer, 3 to 5 are simply
computer). A seat is either a person or the computer. The room gives each phone its seat, the list of who is in which seat, and the
order of the line for hosting. Seat 0 (the squad leader) hosts first.

**Pictures.** The host sends the floor about 9 times a second, at once when something that matters happens. Each picture is complete,
so a lost one costs nothing: the next one covers it.

**Presses.** A phone numbers each button press and keeps sending the ones the host hasn't confirmed, with every message, until a picture
says "seat 4: got up to number 37". The host uses each number once. Lost messages (up to 1 in 5) cost a few hundredths of a second, never
a press. The stick is sent as it is now and needs no confirming.

**Things that happen once** (a basket's sound, "STEAL!" on screen, the final box score) are numbered the same way and repeated in the
pictures until every phone that is present has confirmed them.

**Fair timing.** Every press says which picture the player was looking at, and the host judges it there, as shots already are today. The
host believes that only so far back (a third of a second) and never further than that phone has just been, so claiming "I pressed long
ago" doesn't work. In 3 on 3 against people the host's own thumbs are held back by about what the other phones wait (up to 75 ms), so
the host's seat is no better than the rest. Whether that is enough is what the six-seat test measures: with equal players no seat may
win clearly more than another.

**A player drops out.** Silent for 2 seconds: the computer plays his man, and the others see "Sam's phone dropped. Computer has him".
Heard again: he gets the next picture at once and his man back with it. He misses only what happened meanwhile. Somebody who is late at
the start is the same case: the computer keeps his seat until his phone says hello. Silent for 60 seconds: the seat stays computer for
the rest of the game unless he comes back; the game never waits for anybody.

**The host drops out.**
1. The host saves the whole game at every basket, every change of possession and at least every 5 seconds, and sends that save to all.
   Phones confirm it like a press, so the newest save reaches everybody.
2. No picture for 2.5 seconds: the first phone in line that is still there says "I'm host now, round 2, my newest save is number 41".
   Each further phone in line waits 1.5 seconds longer, so two don't jump at once.
3. Anybody holding a newer save sends it. The new host loads the newest, starts sending pictures, and the game goes on. The old host's
   man is played by the computer.
4. If the old host comes back it hears "round 2", stops hosting and plays on as an ordinary player.
5. Two phones that both claim: the higher round wins; in the same round, the one earlier in line. The other stands down.
6. **A phone can't tell "the host is gone" from "my own connection is gone".** So a phone that was only cut off will, alone, decide it
   is host. When it gets its connection back there are two hosts. The one more phones are following wins, the other goes back to being
   a player. One bad connection never takes the game from the rest, and the rest lose nothing. (With equal numbers, such as two phones
   that each played on alone, the later round wins.)
7. A host that is cut off keeps playing by itself against the computer rather than freezing, and rejoins the others' game when it
   hears them again. What it played alone meanwhile is dropped.

What is lost: at most the few seconds since the last save, never a basket (a basket is saved the moment it counts). Screens show
"Reconnecting" for 3 to 4 seconds. Today the same thing ends the match.

If everybody else leaves, the last phone finishes the game against the computer by itself.

**What the game has to offer the link** (agreeing this with the Park game chat now):
- press: "seat N did this", for any seat, more than one person on a team
- hand a seat to the computer and back
- a picture of the floor for a given seat, and a copy that can be overwritten with one
- save the whole game as plain data, and load it again exactly

## Cheating
A changed host phone can lie: no way of running the game on a phone prevents that. What limits it:

1. **Park pays looks only**, and its results change no rank. A fake win is worth a shirt.
2. **Every phone reports the final score it saw, separately.** The server counts the game only if the reports agree: against the
   computer, all phones present; in 3 on 3, at least one phone from each team. Otherwise "No result", as two phones that disagree get today.
3. **The score can only go up** on every screen, and a save can't lower it. A phone that sees otherwise reports the game as disputed.
4. **The server picks the host** for 3 on 3 against people, at random, and a different team's phone next game. Nobody can choose to host.
5. **Each phone counts its own presses that the host never confirmed** and sends that with its report. A host whose games keep showing
   ignored presses from the other team, or keep ending disputed, stops being given the host seat. This catches a pattern, not one game.
6. **Players can't cheat each other:** the host only lets a phone move its own man, drops anything that isn't a known press, and caps how
   far back a press may claim to be.
7. Only the phones in the room know the channel's name (a random code from the server). Locking the channel to signed-in members of
   the room needs a database rule: written in `docs/park-data.md`, for Cory.

Not solved by this: a host that quietly makes its own team shoot a little better. Only way C solves it. That is why ranked 3 on 3
should wait for C.

## Found on the way (not mine to fix)
Today's two-phone basketball match: if the host closes the app and reopens it, the game is picked up from the save, but a picked-up
game ends at the next quarter's horn whatever the quarter (`sim.ts` endPeriod: `this.opts.start ||`, used by `online-match.tsx`
through `start: kept.start`). So after a host's app restart the match likely ends early. Read from the code, not played. For the
basketball gameplay chat.

## What needs Cory
1. **Which Supabase plan does the app's backend have (Free or Pro limits)?** It decides whether more than one six-phone game can run
   at once. Nothing is blocked meanwhile: building and testing happen on this PC with no service at all.
2. Later, not now: rooms with more than two people need new tables. Exact SQL will be in `docs/park-data.md`.
3. Later, only if Park gets busy: way C, from $5 a month.

## How it will be proven on this PC (no phones, no service)
Three, then six pretend players in one game, with 0, 75 and 150 ms delay each way and 5 to 20% of messages lost; one closes the app in
the middle; the host closes the app. Every screen must agree on score, ball and result. With equal players, no seat may win clearly
more than another. Until the three-man game exists, this runs on today's game with several people sharing a team. Not covered by that:
real phones, real mobile networks and the real Supabase service. Those need Cory and friends.
