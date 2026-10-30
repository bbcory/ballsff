# Cleanup pass from the Grok re-audit

Most of the audit is already built. Grok likely tested signed out or with an empty test account, so it couldn't see those features. Only two things still need real fixes.

## Already in the app (no change)
- **3 Confirmations and pending moves:** you get a short message after lineup changes, adds, drops and claims. Pending claims (with cancel and FAAB) and the trade offers card are on My Team and the league home.
- **4 New league guide:** a step-by-step guide shows on a new league's home before the draft.
- **5 and 6 Superlatives:** all the new awards are there. Awards with no data are hidden. The weekly view, the +10 BB Points tag and the "Your superlatives" section in the Trophy Room are all in place. Comeback/Choke aren't possible because the app doesn't save halftime scores.
- **7 and 8 Scores:** red LIVE and FINAL tags, the winner in bold, pins, "My games" at the top, and Favorite buttons on game pages.
- **9 and 10 Status:** the My players / My teams filters and the "On your roster" tags. These only show when you have matches.
- **11 Stubs:** highlights, badge progress, "I'm here now" and sharing show up once a game is logged.

## Fixes
1. **League home stuck on "Loading your matchup…"**: right now that message stays up forever if loading fails. The fix:
   - If loading fails, show "Couldn't load your matchup" with a Retry button.
   - Only show the loading message while it's actually loading.
   - Keep the existing messages for "no team yet" and "no matchup this week".
2. **Available players showing "0"**: the count shows 0 while the list is still loading. The fix:
   - Hide the count until the players have loaded.
   - The "no players" message and the button to clear filters already exist. I'll make sure they show for all three cases: everyone is rostered, your filters match nobody, or the player list is still loading.

## Technical
- `engine-panels.tsx`: branch on `mq.isError` (with refetch) and `mq.isPending`, then on missing data.
- `players.tsx`: render the count only when `!pool.isLoading`.
