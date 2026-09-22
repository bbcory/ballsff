# Trade Hub + one universal top bar

Two connected pieces: make the top bar identical across Fantasy, Scores and Predict (with a chat shortcut living up there), then free up the bottom nav slot for a full Trade Hub.

## 1. One universal top bar

Today Fantasy has its own header (league picker, bell, avatar, gear) while Scores and Predict share a slightly different one (world switch, title, bell, avatar, gear). They become one shared component used by all three:

```text
[ Fantasy|Scores|Predict ]  Title / league picker   [chat•] [bell] [avatar] [gear]
```

- Same height, spacing, icon sizes and safe-area handling everywhere.
- New chat icon with an unread dot, using the existing chat badge count. It opens the chat list from any of the three sides of the app.
- Fantasy keeps the league picker in the middle slot; Scores and Predict keep their page title there.
- Settings and notification links stay context-aware (fantasy settings vs scores settings).

## 2. Bottom nav change

Fantasy bottom tabs become: Home · Scores · My Team · **Trades** · Players. Chat moves to the top bar.

## 3. The Trade Hub (`/trades`)

One real screen, not a menu of buttons. Four swipeable tabs under a hero strip.

**Hero strip (always visible)**
League-wide pulse: how many players are on the block right now, open offers awaiting you, and your own block status. Tapping the "awaiting you" number jumps to your offers.

**Tab: Block**
- "Top available" — the highest-value players on the block across the league, ranked by our own value engine, each as a card with headshot, position, team, value, owner and the owner's asking note. Tap a card → player sheet; "Make offer" → the offer builder prefilled with that player on the other side.
- Filter row: position, owner team, and sort (value / recently listed).
- "Wanted" rail — what teams say they're looking for, so you can match a need instead of browsing.

**Tab: Teams**
A team-by-team browser. Pick any team and see three grouped lists: **Shopping**, **Listening**, **Untouchable**, plus that team's wants, targets, and (dynasty only) picks on the block. Everything is public in-league. One tap from any player there into a prefilled offer to that team.

**Tab: My block**
Your control panel. Every player on your roster with a three-way tag — Shopping / Listening / Untouchable — plus an optional asking-price note per player. Below that: your wants (positions and, in dynasty, pick rounds) and your **targets** — players on other teams you're interested in. Targets are visible league-wide so the other manager knows there's interest, and they show up on your side of the hub as a shortlist you can offer from instantly.

Dynasty leagues get a separate picks section here (list a 2027 1st, mark a pick untouchable) kept apart from the player lists.

**Tab: Offers**
The existing propose/review flow, moved in unchanged, so every trade action lives in one place. The trade calculator stays reachable from here.

## 4. Creating a trade from anywhere in the hub

Any player card, target, or listed pick has a "Make offer" action. It opens the offer builder with the other team selected and that piece already on their side. From there:

- **Live value as you build** — a running fairness read updates every time you add or remove a piece, showing each side's value and who the deal favours, before you send anything.
- **Suggested packages** — the builder proposes combinations from your own roster (and dynasty picks) that bring the deal into balance, ranked by how little you give up. Tap one to load it, then adjust.
- Suggestions respect the other team's untouchables and wants, and prefer players you have surplus at.

## 5. Notifications

- Someone targets your player → one alert.
- A player you targeted is put on the block → one alert.
Both respect the existing notification settings and per-player de-dupe.

## Technical notes

- New table `trade_block_entries` (league, team, player, status shopping/listening/untouchable, note, updated_at) replacing the boolean `roster_spots.trade_block`, with a migration that carries existing flags over as "shopping". Separate `trade_block_picks` for dynasty pick assets and `trade_targets` (team → player of interest) and `trade_wants` (team → positions/rounds + free text). RLS: read for any active league member, write only for the owning team's manager (or commissioner).
- Server functions in a new `src/lib/trade-block.functions.ts`: `getTradeBlockHub` (one call returning hero counts, top-available board, per-team groupings, wants and targets), plus `setBlockStatus`, `setWants`, `toggleTarget`, `setPickBlock`.
- Top-available ranking reuses the existing league value engine (`player-value.server.ts`) so block values match the rest of the app.
- Shared header extracted to `src/components/app-top-bar.tsx`, consumed by `_league/route.tsx`, `live-shell.tsx` and `predict-shell.tsx`.
- `/trades` becomes the hub shell; the current trades screen content becomes the Offers tab. Watchlist keeps its own page but its block controls point at the new table.
