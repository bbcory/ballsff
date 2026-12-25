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
| nba-passes, nba-defense, nba-offball, nba-cheer, nba-pregame | Basketball chat 2 |
| nfl-stances, nfl-quarterback, nfl-runs, nfl-jukes, nfl-line, nfl-tackles, nfl-kicks | Football chat |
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
