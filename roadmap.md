# Draft System Overhaul

Decisions locked: full-screen room for ALL draft surfaces (league, rookie, solo mock, live mock rooms); 3 swipeable tabs (Grid / Players / My Team); player cards with headshot, rank+ADP, projection+tier, bye+injury, recent form; full drag-to-reorder queue with autopick; commish basics (pause/resume, force autopick); confirm card before picking; countdown ring + screen pulse + push when on the clock; moderate polish; grid cells = headshot + name; draft setup folds into the room as a pre-draft state; full rookie cards (college, draft capital, projection, pick-value hint); My Team tab = lineup + pick grades + team switcher to view any team.

## Tasks
1. Foundations: headshots on the draft board + ADP (from completed platform drafts) + recent form (last-3-game logs) + tier data on the available board; confirm data for rookie cards.
2. Shared room components: shell w/ swipe tabs + sticky status header, on-clock banner w/ countdown ring + pulse, draft grid, player list/cards, confirm card, queue w/ drag reorder, commish bar, pre-draft setup state.
3. Rebuild league draft route (/draft) on the new room; wire queue save, autopick from queue, on-the-clock push notification.
4. Rookie draft mode: rookie cards (college, draft capital, projection, pick value), rookie board.
5. Solo mock (/mock-draft) on the new room via data adapter.
6. Live mock rooms (/live-draft) on the new room via data adapter.
7. Verify: typecheck, build log, Playwright pass through a test league draft at 393x852.
