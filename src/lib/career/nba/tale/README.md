# Basketball's story: the rival and the friend

`index.ts` exports `PACK`. The rival is `bell` and the friend `tay`, whatever they are called in this career: the
rival gets a new made-up name every time, the friend is today's friend from home by first name.

| File | What |
| --- | --- |
| `five.ts` | The first five games of high school, in the owner's words |
| `rival.ts` | The rival from college to the end |
| `friend.ts` | The friend, all the way |
| `read.ts` | How a scene asks what happened. Every number in a line comes from here |
| `world.ts` | What the basketball world keeps (`HoopsWorld.tale`) and the doors |
| `floor.ts` | His line from the game itself, and the night you start on the bench |
| `runner.ts` | Plays the pack by part 1's rules, for `tale.test.ts` only |

## For whoever joins it

- **Open the door `begin` right after a career is made** (`PACK.world(save, "begin")`, then `startTale`). It names the
  rival, puts him on the school of game 1 and makes game 5 the same school. If nobody does, the first scene does it before
  game 1, and the only difference is that the schedule on the Season tab changes then.
- Scenes ask the basketball world, not `TaleNow.games` or `last`. Nothing has to be passed in.
- `sit-next` must be done before the game is set up (`askFor`), so the choice in "Film or the top row" has to be
  answered before the ask is made. It is: that scene comes two steps earlier.
- Ids from part 1 used here: `parent`. This pack brings `amos`, `junie` and `lou` as people, because the shared pack
  has no such ids. The reporter on the phone is the plain name "Dale Pruitt"; the shared pack has its own two.
- Threads: `nba.bell`, `nba.tay`, and two short ones for the night of game 5 (`nba.promise`, `nba.home`), so that more
  than one scene can come after the same game.
- The three endings of the five games are marks (`bells-sunday-gym`, `bell-respects-you`, `bell-went-cold`), not
  `end`, because the rival's thread goes on.
- A game played by hand hands back his line as `watched` on the result (`withWatched` in game-screen.tsx).

## Doors

`begin`, `sit-next` (you come in at the second quarter of the next school game), `bell-hurt` (his knee: that college
season, or about four months), `bell-joins` (he signs with your team for the minimum).

## Decided here

- He plays your position and is a step better than you in school, so his nights look like yours: 11 in a middling
  game, 19 or more in one of ten.
- He comes out for the draft a year after you, as today's rival does, because a career's first draft class is real.
- Two texts of the script are told and not sent, because he isn't answering you at that moment.
- Ignoring his knee makes him stop answering. It can be won back.
- He asks to join your team only if you turned up for him, five seasons in, and then in one career of five.
  Over random careers it is about one in eighteen of the long ones. The league can also put him there by a trade.
