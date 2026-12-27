# Park football: the format

*A proposal, Dec 25, 2026. The rules exist and the computer has played them (see "What the test said"); nothing is drawn, and no screen uses them.*

**In one line:** five on five in a parking lot at night, no line, count to two and come get him, first to 26.

## The rules

| | |
|---|---|
| **Men** | Five a side. Three are the squad. Two are always the computer's: the **snapper**, who blocks and then slips out for a pass, and a **fifth man**. Everybody can catch it. |
| **You** | One man, your own created player, both ways, all game. Before each play the squad picks who throws; alone, it's you unless you say otherwise. |
| **Snap and rush** | No line. Until two lights have gone out over the ball, the free man on defense guards the middle; then he and the passer may run. Once every four downs they may send him at once: a blitz. |
| **Downs** | 50 yards. You start at your own 6. Four downs to get past the middle, then four to score. Never more than eight plays. |
| **Scoring** | Touchdown 6. Then one play: from the 2 for 1 (it works about 6 times in 10), from the 6 for 2 (about 4 in 10). A pick can be run back. Tackled in your own end zone: 2 for them, and the ball. |
| **To win** | First to 26. About 45 plays, eight minutes. |
| **Kicks** | None. Miss on fourth down, and they have it there. |
| **After a score** | Two seconds for the scorer, the try, and the other team starts at its own 6. They always get the ball, so you can always answer. |

**On defense you** have a man. Jump his route, hit or wrap him, go for the ball, or tap the lights to be the one who rushes.

**Friends.** Two or three on one team, against the computer first. Each has his own man, so nobody shares a stick. Tap to call for the ball, and the friend who throws sees your ring light up. If a friend leaves, the computer plays him on. Friends against friends comes later.

**Five plays, no book.** *Cross* (two cut over the middle), *Deep* (two go, one sits), *Flood* (three to one side, short, middle, far), *Pitch* (a toss outside with two in front), and **Draw it**: hold your own man and draw his way on the ground with your thumb, as you would in the dirt.

**The computer's teams.** Eight made-up teams as in the basketball Park: equal men, better thinking the higher you go, and no help for whoever is behind.

## Three wild things that only happen here

1. **The fence plays.** There is no out of bounds on the sides. You bounce off and keep going, you can be put into it, and a ball off the fence is alive until it hits the ground.
2. **Pitch it any time.** After a catch, tap a teammate behind you and he has it, as often as you dare. Drop one and it's anybody's.
3. **Off the hood.** Two parked cars stand on the sides, one in each half. Run at one and you go up and over the man chasing you. The defense knows where they are too.

The rest is today's arcade game: heat, big hits, knockouts, takeovers.

## What the engine does today, and what is new

**It already has:** throws, catches and picks by ratings; routes, coverage, jumping a route; every move, hit and knockout; one man played by a person on offense or defense, and a computer passer who finds him when he calls (career); and the picture of all of it.

**A gift:** the game counts yards to a goal at 100. A 50-yard field is the last 50 of those, so only our own goal line is new.

| New | How big |
|---|---|
| Five men instead of eleven. The rules know men by their job ("left tackle", "safety"), in about 65 places | Medium |
| No line: the count, the one rusher, the blitz, a passer without a pocket | Medium, and the heart of it |
| The same person both ways, without a break | Small |
| Its own score, downs and tries | Small |
| The fence, pitching it, the cars | Medium each, and each needs drawn moves |
| Drawing a route | Small in the rules, medium on the screen |
| Two or three people on one side. Today it is two phones, one on each side | Large. The basketball Park's rooms can be used for getting in |

It goes in like basketball's Park: its own folder, and every line in shared files asleep unless the Park is on, so no other game changes.

## Two answers the rules have

**Throwing short at once, every time.** The ball out long before the count is over beat everything: nothing punished it. Now the defense remembers. After two quick short ones in a row they stand closer and sit on the short throw, harder after three. A run, a deep one, or a throw that waits, and they back off. You can see it before the snap, and what it opens is the grass behind them. The same throw is worth 7.8 yards at first and 5.0 when they sit on it.
**The blitz.** He starts a step and a half off the ball, so there is time to see him and throw over him. Sending him every time is no longer a way to win; it is a choice, about even.

What they cost: on the same 400 games the better player won 74% before and 69% after. Caught (62%), touchdown drives (55%) and length (under 8 minutes) held. Quick means let go in the first 1.1 seconds; most people take 1.4 or more, so only somebody who does it on purpose ever meets it.

## Who is who
**Each of the forty is known by one thing** big enough to tell him from behind at 20 to 30 yards on the Lot's dark blue ground: his hair, a hat, light legs, a bag, one
orange arm (`lib/park/football/lot-looks.ts`: hair, beard, build, with the list of who has what; `components/park/clothes/football-outfits.ts`: clothes). Looks only, and the
same in every game he is in. `lot-outfits.test.ts` holds it: forty different heads, and no paint the phone hasn't built already. Change one of them, and his face for
the card has to be taken again (`scripts/athlete/park/faces.ts`).

**ONE ON ONE and TWO ON TWO have two colors** (`lotOutfits`): yours, which your quarterback and mate have on top too (the ring says which is you) and nobody of theirs has
anywhere; and theirs, their own unless that is one like yours. The quarterback is one of four (`PASSERS`: calm, loud, old, young); they throw the same.
`LotFootball` takes `passer`; left out it is the calm one. Pictures: `scripts/park/lot-men.html` through `cage-men-shot.ts`.

## The biggest risk

**Whether anybody is open, or everybody is.** Our passing is tuned for eleven men and a line that holds. With four receivers, five defenders and three seconds of peace it could be a catch every time, or never. So before anything is drawn, the computer plays a few hundred games against itself: about six or seven passes in ten caught, half the drives a touchdown, the better thumb winning three games of four. If we can't get there, the format is wrong, and we have lost only the rules.

Second: three phones in one down. One against one, the far player wins only 41% at a normal delay. On the same team against the computer nobody loses to that, which is why friends start there.

## What the test said

Modeled people (they react no sooner than a person can, and make mistakes), equal teams, fresh games not used for setting the numbers:

| | Wanted | Five a side, 300 games | Seven a side, 80 to 140 games |
|---|---|---|---|
| Passes caught | 6 or 7 in 10 | 62% | 60 to 68% |
| Drives that end in a touchdown | half | 55% | 50% |
| The better player wins | 3 in 4 | **76%** | **54%** |
| Length | 5 to 8 minutes | 8 | 9 |

Somebody who only mashes buttons lost 95 of 100. Four things had to change for it: a count of **two**, not three (by three the ball was long gone); the free man **guards the middle** until then instead of standing at the ball; the person **is** that free man on defense, so he matters on every play; and a well-timed move is worth more than in the big game, a plain run into a man less.
Not good yet: sacks are rare (2% of plays), (the tries were like that too, since changed: the one for 2 worked 22% of the time, now 39%, and the one for 1 half, now 61%); and it says nothing about whether it is *fun*. That takes a thumb.

## The smallest version worth playing

You and four computer men against one made-up team, in the Lot. The count with one rusher. *Cross*, *Deep*, *Flood* and *Pitch*. Four downs to the middle, four to score, tries for 1 or 2, first to 26. Ordinary sidelines, no cars, no pitching after a catch, no friends.

It answers the only question that matters first: **is five on five without a line fun?** If yes, then in this order: the fence, pitching it, friends, the cars, drawing a route, all eight teams.

## For Cory to choose

1. **Five a side** (my pick: open, fast, everybody touches it) or **seven** (more like real football, slower, a crowd on a phone)?
2. **One man all game** (my pick, your player is you), or whoever has the ball?
3. Helmets, or bare heads and street clothes? It changes how rough the hits may look.
