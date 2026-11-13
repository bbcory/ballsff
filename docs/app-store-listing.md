# App Store listing — November 13, 2026 refresh

Source of truth for the text is `src/lib/store-kit.ts` (`STORE_LISTING`). The admin page **Site admin → Content → App Store Kit** (`/admin/store`) shows it with Copy buttons and character counts, and builds every image from raw screenshots. Sizes were checked against Apple's screenshot, app preview and creative asset specifications on Nov 13, 2026.

## What changed in this refresh

- The listing no longer leads with Ask the Big Baller: he is switched off until the API key is set, and the store text has to match what a reviewer can see. Add him back (promo text first) when he is on.
- New since the last listing: card trading, Team and Player packs, the rebuilt pack opening, reward packs, the Games section, chats with sharing, startup pick trading.
- New image sets: iPad 13", the Search results asset and the Product page header (Apple's creative assets, iOS 27+).

## Screenshots (upload order)

| # | Headline | Screen | What should be on it |
|---|----------|--------|----------------------|
| 1 | Fantasy, done right | `/matchups` | A close matchup, all starters on one screen, projections and win odds. Game day. |
| 2 | Live scores that keep up | `/live` → a live game | Play cards with win chance, mid-game. |
| 3 | Rip a pack every day | `/cards?view=packs` | Mid-rip with cards rising, or a rare card just landed. |
| 4 | Collect real games | `/cards?view=binder` | Binder with rare finishes, or one card open and tilted. |
| 5 | Trade cards with anyone | `/cards?view=trades` | An offer with both sides, or the builder with the value meter. No one else's username. |
| 6 | The Lab | `/lab/trade` | A finished two-sided trade with the Value Grade. |
| 7 | Games that never repeat | `/games` | A perfect-season run mid-build or a Becoming a Baller season. |
| 8 | Your day, your week | `/today` | Matchups with win odds, BB Level, today's challenges. |
| 9 | Earn it all | `/points` | Level ladder with a streak going. |

Sizes the kit builds (same raw screenshots for all):

| Set | Size | Needed? |
|-----|------|---------|
| iPhone 6.9" | 1290 × 2796 | Upload this one; Apple scales it to the other iPhones |
| iPhone 6.3" | 1206 × 2622 | Optional |
| iPhone 6.5" | 1242 × 2688 | Optional |
| iPad 13" | 2064 × 2752 | Required if the app is offered on iPad |

iPad panels have no phone bezel (Apple rejects iPhone frames in iPad screenshots): the screenshot sits in a wide screen card under the headline. If you have an iPad, take the raw shots on it for the iPad set; phone shots work but show the phone layout.

Up to 10 per size, PNG or JPEG. Use your real account, no one else's name or chat on screen, game day so numbers are live.

## Search results asset and product page header

App Store Connect → the version → **Header and Search Results**. Both optional; approved assets can be swapped later without a new build.

| Asset | Size | Safe area (key art must be inside) | Built from |
|-------|------|------------------------------------|------------|
| Search results | 3840 × 2560 (3:2), JPEG | 2168 × 1030 at x 836, y 765 | Screenshots 2, 1 and 3 (live, fantasy, packs) |
| Product page header | 3840 × 1646 (21:9), JPEG | 1646 × 661 at x 1097, y 493 | Screenshot 3 (packs) |

They are built to look different on purpose. Search: "Fantasy. Live scores. Cards." on the left and three phones on the right, so someone scrolling results knows what the app is. Header: "Run your league. Rip a pack." centered over one dimmed screen. No transparency, nothing misleading, suitable for a 4+ audience.

## App preview video

15–30 seconds of real app footage. iPhone: 886 × 1920. iPad: 1200 × 1600. H.264 (High profile, level 4.0 or lower), 30 fps max, 10–12 Mbps, stereo AAC 256 kbps at 44.1 or 48 kHz (a sound track must be present, silence is fine), .mp4/.mov/.m4v, under 500 MB. Poster frame defaults to the 5-second mark.

Shot list (record each a few seconds long, Do Not Disturb on):
1. 0–4 s `/live` — a play card arriving, win chance moving
2. 4–9 s `/matchups` — your matchup, tap a player
3. 9–19 s `/cards?view=packs` — open a pack: slow rip, cards rise, best card last
4. 19–24 s `/cards?view=trades` — builder, pick a card on each side
5. 24–28 s `/lab/trade` — two players in, Value Grade lands
6. 28–30 s `/start` — the Fantasy / Live start screen

Send the clips to Claude to cut and export in both sizes.

## Listing text

See `STORE_LISTING` (name 21/30, subtitle 28/30, promo 147/170, keywords 98/100, description about 3,000/4,000). Keywords don't repeat words from the name or subtitle.

## Review-safety notes

- No betting language (a test guards the listing text). Live Picks are free calls for BB Points; cards trade for cards only; "nothing to buy".
- Pack odds are shown in the app before opening, and the description says so.
- Cards use no player photos. Player names do appear on cards in screenshots; that's how the app shows real box-score results.
- Don't show Creator Studio or any admin page in screenshots.
- Category: Sports primary, Entertainment secondary. Age rating: no change.
