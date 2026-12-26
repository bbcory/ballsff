# Packs: how the catalogue's moves are kept and loaded

The catalogue (docs/arcade-moves-catalog.md) is far too big to download before a game. So:

- **Core**: one file a sport (`arcade-moves-*.bin`, `arcade-football-*.bin`), fetched before the game as today. It does not grow.
- **Packs**: one small file a group, fetched one after another from five seconds into a game, and kept on the phone. Until a pack has
  come, each of its moves is shown as the core move it is `like`.

## Making one
Each pack has one owner and one source file. Nobody edits another's, or anything that is written by a script.

| Pack | Owner |
|---|---|
| nba-handle, nba-dribble, nba-runs, nba-jumpers, nba-layups, nba-dunks | Basketball chat |
| nba-street (Park only: the check, showing off, walking off) | Basketball chat |
| nba-passes, nba-defense, nba-offball, nba-cheer, nba-pregame | Basketball chat 2 |
| nfl-stances, nfl-quarterback, nfl-runs, nfl-jukes, nfl-line, nfl-tackles, nfl-kicks, nfl-after, nfl-big, nfl-fpark (Park only), nfl-contact | Football chat |
| nfl-routes, nfl-catches, nfl-coverage, nfl-cheer, nfl-pregame | Football chat 2 |

    import pack                                   # scripts/athlete/pack.py; its top says what a move is made of
    pack.write("nba-dribble", {"m_snatch": dict(q=…, h=…, c=…, marks=[…], ball=…, grip=…, like="m_back", name="Snatch back")})

It writes the pack's file and its list (`src/components/rebuild/athlete/packs/<pack>.ts`), or says what is wrong and writes nothing. It always writes
the whole pack: give it every move, old and new. A move costs about 2.6 kB, and each sport has 1.5 MB.

**Marks** are frames the game steers by (take-off, release, landing). They must mean the same as in the `like` move; there must be as many.

## Using one in a game
`src/components/rebuild/athlete/packs.ts`:

    const id = ready("m_snatch", "nba");          // it, or what it is like while its pack is on its way
    ath.play(id, …)

Ask **once, as the move starts**, and keep the answer: it changes when the pack comes. Pick only from things both phones in an online game know
(who he is, the count, the spot), never Math.random. Different phones may have different packs, so a pick may never change what happens in the game.
`has(id, sport)` = is it here. `want("nba-dunks")` = fetch it now, for something about to be needed (before the game: nba-pregame).
`tags` and `hands` from the pack come with the move (`packClip(id, sport)`).

With the arcade look off, none of this is fetched or run.

## Checking one
    bun scripts/athlete/bar.ts nba-dribble              the whole pack (needs no browser; about 0.15 s a move)
    bun scripts/athlete/bar.ts nba-dribble m_snatch     one move
    bun scripts/athlete/bar.ts all                      every pack there is

PASS or FAIL and why, for each move, and an error at the end if any failed. It plays the packed file through the game's own `Athlete`, on a slight, an ordinary
and a big man, both ways round, all the way through and cut off part way. The limits are at the top of the file (`BAR`). It uses the real arcade body, so
"right hand in thigh, big man frame 14" is what you would see.

- **It decides.** A move that fails is never picked in a game: the core move it is `like` plays instead (`packs/not-yet.ts`, which checking a whole pack
  rewrites). The catalogue page still shows it, marked "Needs work". If you think the check is wrong about one, say so; don't work round it.
- **It can't see** whether a move reads, has a wind-up, or looks good. Watch it in a real game at 844x390 too.
- **Hands**: the game itself stops a wrist where a person's stops, so don't correct wrists by hand. The bar fails a wrist past its limit and
  shoes through each other. It measures how long an empty arm is held out straight and an empty hand bent back (`STATS=1`: `plank`, `cocked`) but does
  not judge them: a stiff-arm is out, and a blocker's palms are up, on purpose. Look for the others yourself.
- **See the whole pack at once**: `sheet.html?pack=nba-dunks&n=11` (on the phone bench) draws every move at six moments, slim and heavy, with the bar's words.
- **looks like X** means that even at its most different moment it is within 3.5 inches a joint of X, or X mirrored.
- Give `go` for a move during which the game carries him (a layup, a juke), or his planted feet will be said to slide.
- The game already keeps hands out of thighs, trunk and head, and carries a hand's or foot's speed from one move into the next. Draw the pose you mean;
  don't draw round the body.
