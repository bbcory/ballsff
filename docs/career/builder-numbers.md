# The numbers behind the builder plan (Dec 25, 2026)

Scripts: `scripts/career-review/`. Everything is measured on this branch's own code. A scripted player played the games, not a person.

## What the points can reach (`builds.ts`, 3,000 legal builds a position)
"Screen" is the builder's own "Best". "Point by point" is the 40 strongest of those builds, spent as well as we could. There may be better still.

| Position | Screen: lowest / middle / top | Point by point, top | Screen was too low |
|---|---|---|---|
| PG | 86 / 91 / 94 | 97 | 40 of 40 |
| SG | 86 / 90 / 92 | 94 | 40 of 40 |
| SF | 85 / 89 / 92 | 93 | 40 of 40 |
| PF | 85 / 90 / 92 | 93 | 39 of 40 |
| C | 83 / 91 / 94 | 95 | 39 of 40 |
| QB | 81 / 87 / 90 | 91 | 40 of 40 |
| RB | 81 / 87 / 90 | 92 | 40 of 40 |
| WR | 81 / 87 / 91 | 92 | 40 of 40 |
| TE | 81 / 87 / 91 | 92 | 39 of 40 |
| EDGE | 82 / 88 / 91 | 92 | 40 of 40 |
| LB | 82 / 87 / 91 | 91 | 23 of 40 |
| CB | 81 / 87 / 92 | 93 | 37 of 40 |
| S | 82 / 88 / 92 | 92 | 5 of 40 |

- Balanced pies are the lowest on average at every position: about 1 to 3 points under the best slice.
- Height: guards and backs are best short, centers and quarterbacks tall. A 7'4" center averages 3 points more than a 6'8" one, a 6'7" quarterback
  almost 5 more than a 5'10" one.
- With every limit raised as far as feats allow, basketball tops out at 99 and football at 97 or 98.
- **Reaching 95 in football** (`cap.ts`, a first look at one quarterback set): today 91. A tenth more points 93. Softer weak areas 95, middle build 92.

## After step one (`tops.ts`, 250 builds a position, the honest "Best")
| | PG | SG | SF | PF | C | QB | RB | WR | TE | EDGE | LB | CB | S |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Lowest | 91 | 89 | 89 | 88 | 85 | 83 | 87 | 86 | 85 | 87 | 85 | 84 | 84 |
| Middle | 93 | 92 | 91 | 91 | 92 | 90 | 90 | 90 | 90 | 91 | 90 | 90 | 90 |
| Top | 95 | 94 | 93 | 93 | 94 | 93 | 93 | 93 | 93 | 94 | 93 | 94 | 94 |

## How builds play (`play.ts builds`, 60 full pro games each, same games for every build)
Grade, with the 95% range. Differences inside it are not differences.

| Position | Highest | Lowest |
|---|---|---|
| PG | All-Around Guard 74.9 (±1.0) | Pure Sharpshooter 73.8 (±1.2) |
| SG | Lockdown Defender 75.3 (±1.1) | Floor General 74.3 (±1.3) |
| SF | Lockdown Defender 75.5 (±1.2) | Pure Slasher 73.4 (±1.0) |
| PF | All-Around Big 76.4 (±0.9) | Playmaking Finisher 74.0 (±1.1) |
| C | Point Center 75.0 (±1.2) | Paint Scorer 71.6 (±1.5) |
| QB | Gunslinger 74.8 (±1.0) | Balanced 72.2 (±0.9) |
| RB | Elusive Back 70.8 (±1.1) | All-Purpose 68.3 (±1.0) |
| WR | Jump-Ball Winner 75.8 (±1.3) | Complete Receiver 72.4 (±1.2) |
| TE | Red-Zone Target 74.0 (±1.0) | Complete Tight End 71.1 (±1.0) |
| EDGE | Speed Rusher 74.9 (±1.6) | Chaser 72.4 (±1.4) |
| LB | Coverage Backer 73.3 (±0.8) | Three-Down Backer 72.0 (±0.8) |
| CB | Shadow Corner 72.1 (±0.7) | Press Corner and Playmaker 71.1 |
| S | Matchup Safety 70.4 (±0.5) | Center Fielder 70.0 (±0.5) |

No build is broken. The trouble is the other way round: many feel alike. A lockdown point guard scores 30 a game, and safeties can't be told apart.

## Takeovers (`play.ts takeovers`, PG and SG, 60 games each, against the same games with none)
- 24 choices. Biggest average change in margin 0.7 points (±1.5), in grade 0.5 (±0.5). Eight changed neither at all, to one decimal.
- On 0.4 to 1.0 times a game, for 8 to 21 seconds. Other basketball positions: 0.1 to 0.9 times. Football: 2.3 to 3.6 times, 13 to 24 snaps.
- The scripted player doesn't change how he plays when it comes on. A person might get more from it.
- Not measured yet: what football's takeovers are worth.

## Careers (`careers.ts`, whole careers in the real league, every game simmed)
| Player | Limit at the start | Raises earned | Highest limit later | Peak |
|---|---|---|---|---|
| PG, spent for him | 90 | 5 | 93 | 90 |
| PG, point by point | 96 | 15 | 99 | 95 |
| SF, spent for him | 89 | 1 | 91 | 88 |
| SF, point by point | 92 | 10 | 95 | 93 |
| C, spent for him | 88 | 0 | 89 | 86 |
| C, point by point | 93 | 1 | 94 | 90 |
| WR, spent for him | 88 | 0 | 88 | 87 |

One career each, and the pies differ, so read it as a hint: those who start higher win more and are raised more.

## The screens (`walk.ts`, both sports, 390 by 844 and 844 by 390)
- A finished player: 9 screens, 16 taps on this walk (some only to look), 4 boxes to type in.
- Points screen: 19 things to tap upright, 18 of them under 44 pixels in one direction. Sideways its list is about 21 windows long.
- Takeover screen: 3 screens long upright, over 8 sideways.
- Choosing again later: over 3 screens long upright, almost 9 sideways.

## Takeovers and badges, word by word
From Checking moves' table (read from the code, not played).
- Same strength at every rarity: Laser Focus, Rocket Arm, Escape Artist, Ankle Breaker, Bulldozer, Separation, Jump Ball, Catch and Go, Game Wrecker,
  Enforcer, Lockdown, Ball Hawk (all football).
- One thing, two names: Needle Threader and Extra Zip (QB), Hard to Grab and Thick Skin (RB), Speed Rush and Heavy Hands, Fast Get-Off and Backside
  Chase, Freight Train and Second Effort (EDGE), Passing Lanes and Play Recognition (LB), Zone Wall and Swat (CB).
- Stop improving after Gold on some shots: Tough Shot Maker, From Anywhere (basketball).
- Words that don't match: Club Hand, Mirror, Anvil, Patience, Chip Block (football badges).
