# Rebuild's hard words (Cory, Dec 29)

## How to put it on a screen

```tsx
import { Hard } from "../hard";
<Hard w="nba.apron2" now={`You're ${money(over)} over it.`} />
```

- `w`: a key from `src/lib/rebuild/words.ts`. `now`: one line about his own team, with its number (leave it out if there is none).
- It draws nothing but the small "?" (after its children, if it has any), only in the arcade look and while Settings → "Explain hard words" is on.
- It works inside a row that is a button: its tap stops there.
- One "?" per word per screen is enough. Put it on a section title or the first place the word appears, not on every row of a list.
- Plainer line first: `arcadeOn() ? "No: your payroll is too high to add salaries together" : "Not over the second apron"`.
- Example: the basketball cap desk (`nba/nba-office.tsx`, `CapDesk`).

## The lines that would lose a newcomer, worst first

Found by reading every string on the franchise screens (not by playing all four). "Say" is the plainer line; "?" is the key.

### Basketball (Football hits)
1. Trade refused, `lib/rebuild/nba/trade.ts:514-515` "would leave you over the second apron, where you can only swap one contract…" / "over the first apron, so you'd have to send out at least…". Say "Your payroll is too high for this: send at least $X." ? nba.apron1 / nba.apron2
2. `lib/rebuild/nba/trade.ts:145-146` "locked under the first apron this season…". Say "Your payroll can't pass $X this season." ? nba.hardcap
3. Free agents, `nba/nba-agents.tsx:63` "you sign players with exceptions (the mid-level, the bi-annual)…". Say "Over the cap you can still sign: a set amount once a season, minimum deals, and your own players." ? nba.exception
4. Player page, `nba/nba-player.tsx:388` "Full Bird / Early Bird / Non-Bird". Say "You can go over the cap to keep him, up to $X." ? nba.bird
5. `nba/nba-trade.tsx:427` "Frozen by the second-apron penalty". Say "This pick can't be traded." ? nba.apron2
6. Player page, `nba/nba-player.tsx:405-420` options and "Rookie scale deal… restricted free agent". ? nba.option, nba.rookie, nba.rfa
7. Summer, `nba/nba-offseason.tsx:502-534` "Qualifying offer", "options". Say "Keep the right to match?" ? nba.qo, nba.option
8. "Offer sheet" (`nba-offseason.tsx:642`, `market.ts:422-496`). ? nba.sheet
9. Extensions (`nba-office.tsx:307`, `market.ts:187-211`). ? nba.extension
10. Two-way lines (`nba-team.tsx:28,308`, `nba-office.tsx:409`). ? nba.twoway
11. "Waive and stretch", dead money (player page, cap desk). ? nba.dead, nba.stretch
12. "No-trade clause" (`nba-trade.tsx:411`). ? nba.ntc

Done on the cap desk already: aprons, tax, floor, hard cap, mid-levels, bi-annual, matching, two-way, dead money.

### Football (Football gameplay: Team and Office; Football catch: offseason, draft, player sheet)
1. Restructure, `player-sheet.tsx:462-469` "salary becomes bonus… add to later years". Say "Free $X now, pay it later." ? nfl.restructure
2. Release, `player-sheet.tsx:480` "stays on your cap as dead money", June 1. Say "Cutting him still costs $X." ? nfl.dead, nfl.june1
3. Tags and tenders, `offseason.tsx:406`, `market.ts:171` "franchise or transition tag", "RFA tender", "Exclusive rights tender". Say "Keep him one more year." ? nfl.tag, nfl.transition, nfl.tender
4. `player-sheet.tsx:401-403` "cap hit", "Guaranteed left". ? nfl.caphit, nfl.guaranteed
5. `offseason.tsx:494` "fifth-year option". ? nfl.fifth
6. `offseason.tsx:821-832` "Offer sheet… Match". ? nfl.sheet
7. Waivers, `office-agents.tsx:65,159`. Say "Just released: put in a claim." ? nfl.waivers
8. Practice squad limits, `office.ts:171-173`. ? nfl.ps
9. Injured reserve, `player-sheet.tsx:453`, `office.ts` "IR". ? nfl.ir
10. "Holdout" (`assistant-card.tsx:44-51`, hub). ? nfl.holdout
11. "Cap space" headers (`office-tab.tsx:104`, `offseason.tsx:400`). Say "Room to spend". ? nfl.cap

### Baseball (Park courts)
1. `lib/rebuild/mlb/roster.ts:83,115` "out of options… designated for assignment and clear waivers". Say "Sending him down now means other clubs may take him." ? mlb.options, mlb.waivers
2. "Designate", `mlb-player.tsx:42,226-227`. Say "Take him off the roster." ? mlb.dfa
3. "40-man roster" everywhere (`mlb-player.tsx:220`, `flow.ts:44`, `money.ts:239`). ? mlb.forty
4. Rule 5, `mlb-winter.tsx:143,187`, `mlb-farm.tsx:56`. Say "Protect him or another club can take him." ? mlb.rule5
5. "arbitration", "service", "Super Two" (`view.ts:79-90`, `mlb-winter.tsx:148,219`). ? mlb.arb, mlb.service, mlb.super2
6. "Tender / non-tender" (`offseason.ts:40,54`). Say "Keep him or let him go." ? mlb.tender
7. "Qualifying offer" (`mlb-office.tsx:265`, `mlb-winter.tsx:127`). ? mlb.qo
8. "Club option / player option / buyout" (`mlb-winter.tsx:124-131`). ? mlb.option
9. "Luxury tax" (`mlb-office.tsx:46`, `mlb-winter.tsx:78`). ? mlb.tax
10. "60-day list", "No-trade clause" (`mlb-player.tsx:58,217`). ? mlb.il, mlb.ntc

### Hockey (City planner)
1. "Exempt" flag, `nhl-team.tsx:173,180` (means nothing to a newcomer). Say "Safe to send down". ? nhl.waivers
2. Waivers, `nhl-player.tsx:129,145,163`. Say "Other teams get a day to take him." ? nhl.waivers
3. "Offer sheet" + picks, `nhl-player.tsx:227,252`, `nhl-summer.tsx:182,207`. ? nhl.sheet
4. "Arbitration", `nhl-summer.tsx:141-181`. ? nhl.arb, nhl.qo
5. "LTIR / Long-term IR", `nhl-player.tsx:48,151`. ? nhl.ltir, nhl.ir
6. "Buyouts and kept pay", "Dead money", `nhl-office.tsx:44,80`. ? nhl.buyout, nhl.retain, nhl.cap
7. "Entry-level deal", `nhl-player.tsx:129`. ? nhl.elc
8. "RFA / UFA" (`nhl-summer.tsx:137`, `nhl-office.tsx:271`). Say the words out. ? nhl.rfa, nhl.ufa
9. "No-move / no-trade / modified" (`nhl-player.tsx`). ? nhl.nmc
